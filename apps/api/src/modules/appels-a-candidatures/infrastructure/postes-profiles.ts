import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { linkAppelACandidaturesPostesProfilesRawQuery } from '../../../generated/prisma/sql';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';
import { UnknownPosteProfile } from '../domain/appel-a-candidatures';
import { suggestionOrderOf, type TargetPoste } from '../domain/target-poste';

type OfferedPosteProfile = { fonction: CourDeCassationFonction; id: string; precision: string };
type SuggestedPosteProfile = OfferedPosteProfile & { lastAppelPublishedOn: DateOnly | null };

/** the profiled postes of the Cour de cassation an appel picks again or adds with the precision of a line */
@Injectable()
export class PostesProfiles {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** those a line or a candidature still names with the precision a line typed last */
  offered(postes?: readonly CourDeCassationFonction[]): Promise<OfferedPosteProfile[]> {
    return this.named({ ...(postes && { fonction: { in: [...postes] } }) });
  }

  async suggested(): Promise<SuggestedPosteProfile[]> {
    const postes = await this.named({ withdrawnAt: null });
    const lines = await this.db.tx.appelACandidaturesTargetPoste.findMany({
      select: {
        appel: { select: { publishedOn: true } },
        posteProfileId: true,
      } satisfies Prisma.AppelACandidaturesTargetPosteSelect,
      where: {
        // the date of an appel never published is only planned and candidates never saw it
        appel: { publishedOn: { not: null }, status: 'PUBLISHED' },
        posteProfileId: { in: postes.map(({ id }) => id) },
      },
    });
    const lastAppels = new Map<string, Date>();
    for (const { appel, posteProfileId } of lines) {
      if (!posteProfileId || !appel.publishedOn) continue;
      const last = lastAppels.get(posteProfileId);
      if (!last || appel.publishedOn > last) lastAppels.set(posteProfileId, appel.publishedOn);
    }
    return suggestionOrderOf(
      postes.map((poste) => ({
        ...poste,
        lastAppelPublishedOn: DateOnly.fromOptionalUtcDate(lastAppels.get(poste.id) ?? null),
      })),
    );
  }

  @Transactional(Propagation.Mandatory)
  async restore(command: { id: string }): Promise<void> {
    const { count } = await this.db.tx.courDeCassationPosteProfile.updateMany({
      data: { withdrawnAt: null, withdrawnById: null },
      where: { id: command.id },
    });
    if (count === 0) throw new NotFoundException();
  }

  /** a poste withdrawn again keeps the date and the author of its first withdrawal */
  @Transactional(Propagation.Mandatory)
  async withdraw(command: { authorId: string; id: string }): Promise<void> {
    const { count } = await this.db.tx.courDeCassationPosteProfile.updateMany({
      data: { withdrawnAt: this.clock.now(), withdrawnById: command.authorId },
      where: { id: command.id, withdrawnAt: null },
    });
    if (count > 0) return;
    const known = await this.db.tx.courDeCassationPosteProfile.count({ where: { id: command.id } });
    if (known === 0) throw new NotFoundException();
  }

  private async named(where: Prisma.CourDeCassationPosteProfileWhereInput): Promise<OfferedPosteProfile[]> {
    const postes = await this.db.tx.courDeCassationPosteProfile.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        fonction: true,
        id: true,
        lines: {
          orderBy: [{ precisionTypedAt: { nulls: 'last', sort: 'desc' } }, { id: 'desc' }],
          select: { precision: true },
          take: 1,
          where: { precision: { not: null } },
        },
        precision: true,
      } satisfies Prisma.CourDeCassationPosteProfileSelect,
      where: { ...where, OR: [{ lines: { some: {} } }, { candidatures: { some: {} } }] },
    });
    return postes.map(({ fonction, id, lines, precision }) => ({
      fonction,
      id,
      precision: lines[0]?.precision ?? precision,
    }));
  }

  /** before the lines of an appel are written: each poste they pick exists for their fonction */
  @Transactional(Propagation.Mandatory)
  async ensureKnown(lines: readonly TargetPoste[]): Promise<void> {
    const picked = lines.flatMap(({ fonction, posteProfileId }) =>
      posteProfileId ? [{ fonction, id: posteProfileId }] : [],
    );
    if (picked.length === 0) return;
    const known = await this.db.tx.courDeCassationPosteProfile.count({ where: { OR: picked } });
    if (known < picked.length) throw new UnknownPosteProfile();
  }

  /**
   * after each write of the lines of an appel: a line still without poste adds one and the candidatures follow their line
   *
   * @param found the postes lines found by their precision, which come back in the suggestions
   */
  @Transactional(Propagation.Mandatory)
  async link(
    appel: { authorId: string; id: string },
    lines: readonly TargetPoste[],
    found: readonly string[],
  ): Promise<void> {
    const added: { fonction: CourDeCassationFonction; id: string; precision: string }[] = [];
    const named = lines.flatMap(({ fonction, id, posteProfileId, precision, profiled }) => {
      if (posteProfileId) return [{ lineId: id, posteProfileId }];
      if (!profiled || !precision) return [];
      const poste = { fonction, id: makeId(), precision };
      added.push(poste);
      return [{ lineId: id, posteProfileId: poste.id }];
    });

    await this.db.tx.courDeCassationPosteProfile.createMany({
      data: added.map((poste) => ({ ...poste, authorId: appel.authorId, createdAt: this.clock.now() })),
    });
    await this.db.tx.$queryRawTyped(
      linkAppelACandidaturesPostesProfilesRawQuery(
        appel.id,
        named.map(({ lineId }) => lineId),
        named.map(({ posteProfileId }) => posteProfileId),
      ),
    );
    if (found.length > 0)
      await this.db.tx.courDeCassationPosteProfile.updateMany({
        data: { withdrawnAt: null, withdrawnById: null },
        where: { id: { in: [...found] }, withdrawnAt: { not: null } },
      });
  }
}
