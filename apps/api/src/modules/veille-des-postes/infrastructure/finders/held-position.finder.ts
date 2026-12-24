import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import type { Civility } from '../../../magistrat/domain/magistrat-name';
import { isRemovedCourt } from '../../../shared/court';
import { currentPositionIdOf } from '../../../shared/current-position';
import { civilityOf } from '../../domain/holder-title';
import { isHeadOfCourt, type WatchedPosition } from '../../domain/position-alert';
import { hasLapsed } from '../../domain/position-vacancy';
import { watchedPositionOf } from '../../domain/watched-position';

import { DeclaredVacancyFinder } from './declared-vacancy.finder';

export type HeldPosition = {
  birthDate: DateOnly | null;
  civility: Civility | null;
  courtId: string;
  holderStatus: 'CURRENT';
  installationDate: DateOnly | null;
  positionId: number;
  watched: WatchedPosition;
};
type LeftPosition = { holderStatus: 'FORMER' };

@Injectable()
export class HeldPositionFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly declaredVacancies: DeclaredVacancyFinder,
  ) {}

  /**
   * the position where a vacancy is declared or can be, held or left by the magistrat. Not found once they left it
   * without a vacancy to keep
   */
  async byHolder(query: { magistratId: string; positionId: number }): Promise<HeldPosition | LeftPosition> {
    const current = await this.#findCurrentOf(query);
    if (current?.positionId === query.positionId) return current;

    // still in post on another position of their court, a tribunal having one per grade, even once their vacancy is reset
    const asked = current && (await this.#findWatched(query.positionId));
    if (asked && isHeadOfCourt(asked.watched) && asked.courtId === current.courtId) return current;

    const vacancy = await this.declaredVacancies.byHolder(query);
    if (!vacancy?.headsOpenCourt || hasLapsed(vacancy)) throw new NotFoundException();

    return { holderStatus: 'FORMER' };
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

    const position = await this.#findWatched(positionId);
    if (!position) return null;

    return {
      birthDate: DateOnly.fromOptionalUtcDate(magistrat.birthDate),
      civility: civilityOf(magistrat.civilite),
      courtId: position.courtId,
      holderStatus: 'CURRENT',
      installationDate: DateOnly.fromOptionalUtcDate(magistrat.installationDate),
      positionId,
      watched: position.watched,
    };
  }

  /** null unless a table of the veille lists the position */
  async #findWatched(positionId: number): Promise<Pick<HeldPosition, 'courtId' | 'watched'> | null> {
    const position = await this.db.tx.position.findUnique({
      select: {
        functionId: true,
        gradeId: true,
        jurisdiction: { select: { codejur: true, dateSuppression: true, typeJur: true } },
      } satisfies Prisma.PositionSelect,
      where: { id: positionId },
    });
    if (!position || isRemovedCourt(position.jurisdiction.dateSuppression, this.clock.now())) return null;

    const courtId = position.jurisdiction.codejur;
    const watched = watchedPositionOf({
      courtTypeId: position.jurisdiction.typeJur,
      functionId: position.functionId,
      gradeId: position.gradeId,
      jurisdictionId: courtId,
    });
    return watched && { courtId, watched };
  }
}
