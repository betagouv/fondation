import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import type { Civility } from '../../../magistrat/domain/magistrat-name';
import { currentPosteIdOf } from '../../../shared/current-poste';
import { isRemovedJuridiction } from '../../../shared/juridiction';
import { civilityOf } from '../../domain/magistrat-title';
import { isHeadOfJuridiction, type WatchedPoste } from '../../domain/poste-alert';
import { hasLapsed } from '../../domain/vacance-poste';
import { watchedPosteOf } from '../../domain/watched-poste';

import { DeclaredVacanceFinder } from './declared-vacance.finder';

export type HeldPoste = {
  birthDate: DateOnly | null;
  civility: Civility | null;
  installationDate: DateOnly | null;
  juridictionId: string;
  magistratTenure: 'CURRENT';
  posteId: number;
  watched: WatchedPoste;
};
export type LeftPoste = { juridictionId: string; magistratTenure: 'FORMER'; watched: WatchedPoste };

@Injectable()
export class HeldPosteFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly declaredVacances: DeclaredVacanceFinder,
  ) {}

  /**
   * the poste the veille des postes shows with the magistrat, who holds it or left it. Not found once they left it
   * without a vacance to keep
   */
  async byMagistrat(query: { magistratId: string; posteId: number }): Promise<HeldPoste | LeftPoste> {
    const current = await this.findCurrentOf(query);
    if (current?.posteId === query.posteId) return current;

    // still in poste on another poste of their juridiction, a tribunal having one per grade, even once their
    // vacance is reset
    const asked = current && (await this.findWatched(query.posteId));
    if (asked && isHeadOfJuridiction(asked.watched) && asked.juridictionId === current.juridictionId)
      return current;

    const vacance = await this.declaredVacances.byMagistrat(query);
    if (!vacance?.watched || hasLapsed(vacance)) throw new NotFoundException();

    return { juridictionId: vacance.juridictionId, magistratTenure: 'FORMER', watched: vacance.watched };
  }

  private async findCurrentOf({ magistratId }: { magistratId: string }): Promise<HeldPoste | null> {
    const magistrat = await this.db.tx.magistrat.findUnique({
      select: {
        birthDate: true,
        civilite: true,
        currentPosteId: true,
        installationDate: true,
        status: true,
      } satisfies Prisma.MagistratSelect,
      where: { id: magistratId },
    });
    const posteId = currentPosteIdOf(magistrat?.currentPosteId);
    if (magistrat?.status !== 'ACTIVE' || !Number.isFinite(posteId)) return null;

    const poste = await this.findWatched(posteId);
    if (!poste) return null;

    return {
      birthDate: DateOnly.fromOptionalUtcDate(magistrat.birthDate),
      civility: civilityOf(magistrat.civilite),
      installationDate: DateOnly.fromOptionalUtcDate(magistrat.installationDate),
      juridictionId: poste.juridictionId,
      magistratTenure: 'CURRENT',
      posteId,
      watched: poste.watched,
    };
  }

  /** null unless a table of the veille des postes lists the poste */
  private async findWatched(posteId: number): Promise<Pick<HeldPoste, 'juridictionId' | 'watched'> | null> {
    const poste = await this.db.tx.poste.findUnique({
      select: {
        fonctionId: true,
        gradeId: true,
        juridiction: { select: { codejur: true, dateSuppression: true, typeJur: true } },
      } satisfies Prisma.PosteSelect,
      where: { id: posteId },
    });
    if (!poste || isRemovedJuridiction(poste.juridiction.dateSuppression, this.clock.now())) return null;

    const juridictionId = poste.juridiction.codejur;
    const watched = watchedPosteOf({
      fonctionId: poste.fonctionId,
      gradeId: poste.gradeId,
      juridictionId: juridictionId,
      juridictionTypeId: poste.juridiction.typeJur,
    });
    return watched && { juridictionId, watched };
  }
}
