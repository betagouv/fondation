import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import type { Civility } from '../../../magistrat/domain/magistrat-name';
import { isRemovedCourt } from '../../../shared/court';
import { currentPositionIdOf } from '../../../shared/current-position';
import { civilityOf } from '../../domain/holder-title';
import type { WatchedPosition } from '../../domain/position-alert';
import { hasLapsed } from '../../domain/position-vacancy';
import { watchedPositionOf } from '../../domain/watched-position';

import { DeclaredVacancyFinder } from './declared-vacancy.finder';

export type HeldPosition = {
  birthDate: DateOnly | null;
  civility: Civility | null;
  courtId: string;
  installationDate: DateOnly | null;
  positionId: number;
  watched: WatchedPosition;
};

@Injectable()
export class HeldPositionFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly declaredVacancies: DeclaredVacancyFinder,
  ) {}

  /**
   * what the magistrat holds where a vacancy is declared or can be: null once they left a court whose vacancy
   * they keep. Not found on a position they left without such a vacancy
   */
  async byHolder(query: { magistratId: string; positionId: number }): Promise<HeldPosition | null> {
    const current = await this.#findCurrentOf(query);
    if (current?.positionId === query.positionId) return current;

    const vacancy = await this.declaredVacancies.byHolder(query);
    if (!vacancy?.headsOpenCourt || hasLapsed(vacancy)) throw new NotFoundException();

    return current?.courtId === vacancy.courtId ? current : null;
  }

  /** the position LOLFI gives the magistrat today: not found unless a table of the veille lists it */
  async currentOf(query: { magistratId: string }): Promise<HeldPosition> {
    const current = await this.#findCurrentOf(query);
    if (!current) throw new NotFoundException();

    return current;
  }

  async #findCurrentOf({ magistratId }: { magistratId: string }): Promise<HeldPosition | null> {
    const magistrat = await this.db.tx.magistrat.findUnique({
      select: {
        birthDate: true,
        civilite: true,
        currentPositionId: true,
        installationDate: true,
        status: true,
      } satisfies Prisma.MagistratSelect,
      where: { id: magistratId },
    });
    const positionId = currentPositionIdOf(magistrat?.currentPositionId);
    if (magistrat?.status !== 'ACTIVE' || !Number.isFinite(positionId)) return null;

    const position = await this.db.tx.position.findUnique({
      select: {
        functionId: true,
        gradeId: true,
        jurisdiction: { select: { codejur: true, dateSuppression: true, typeJur: true } },
      } satisfies Prisma.PositionSelect,
      where: { id: positionId },
    });
    const removed = position && isRemovedCourt(position.jurisdiction.dateSuppression, this.clock.now());
    const watched =
      position &&
      !removed &&
      watchedPositionOf({
        courtTypeId: position.jurisdiction.typeJur,
        functionId: position.functionId,
        gradeId: position.gradeId,
        jurisdictionId: position.jurisdiction.codejur,
      });
    if (!watched) return null;

    return {
      birthDate: DateOnly.fromOptionalUtcDate(magistrat.birthDate),
      civility: civilityOf(magistrat.civilite),
      courtId: position.jurisdiction.codejur,
      installationDate: DateOnly.fromOptionalUtcDate(magistrat.installationDate),
      positionId,
      watched,
    };
  }
}
