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
import { watchedPositionOf } from '../../domain/watched-position';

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
  ) {}

  /** the position a vacancy is declared on: not found once LOLFI moved the magistrat to another one */
  async byHolder({
    magistratId,
    positionId,
  }: {
    magistratId: string;
    positionId: number;
  }): Promise<HeldPosition> {
    const held = await this.currentOf({ magistratId });
    if (held.positionId !== positionId) throw new NotFoundException();

    return held;
  }

  /** the position LOLFI gives the magistrat today: not found unless a table of the veille lists it */
  async currentOf({ magistratId }: { magistratId: string }): Promise<HeldPosition> {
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
    if (magistrat?.status !== 'ACTIVE' || !Number.isFinite(positionId)) throw new NotFoundException();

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
    if (!watched) throw new NotFoundException();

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
