import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import type { Civility } from '../../../magistrat/domain/magistrat-name';
import { currentPosteIdOf } from '../../../shared/current-poste';
import { isRemovedJuridiction } from '../../../shared/juridiction';
import { civilityOf } from '../../domain/magistrat-title';
import type { WatchedPoste } from '../../domain/poste-alert';
import { watchedPosteOf } from '../../domain/watched-poste';

export type HeldPoste = {
  birthDate: DateOnly | null;
  civility: Civility | null;
  installationDate: DateOnly | null;
  juridictionId: string;
  posteId: number;
  watched: WatchedPoste;
};

@Injectable()
export class HeldPosteFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /**
   * the poste LOLFI gives the magistrat today carries the vacances declared on them: not found unless a
   * table of the veille des postes lists it
   */
  async byMagistrat({ magistratId }: { magistratId: string }): Promise<HeldPoste> {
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
    if (magistrat?.status !== 'ACTIVE' || !Number.isFinite(posteId)) throw new NotFoundException();

    const poste = await this.db.tx.poste.findUnique({
      select: {
        fonctionId: true,
        gradeId: true,
        juridiction: { select: { codejur: true, dateSuppression: true, typeJur: true } },
      } satisfies Prisma.PosteSelect,
      where: { id: posteId },
    });
    const removed = poste && isRemovedJuridiction(poste.juridiction.dateSuppression, this.clock.now());
    const watched =
      poste &&
      !removed &&
      watchedPosteOf({
        fonctionId: poste.fonctionId,
        gradeId: poste.gradeId,
        juridictionId: poste.juridiction.codejur,
        juridictionTypeId: poste.juridiction.typeJur,
      });
    if (!watched) throw new NotFoundException();

    return {
      birthDate: DateOnly.fromOptionalUtcDate(magistrat.birthDate),
      civility: civilityOf(magistrat.civilite),
      installationDate: DateOnly.fromOptionalUtcDate(magistrat.installationDate),
      juridictionId: poste.juridiction.codejur,
      posteId,
      watched,
    };
  }
}
