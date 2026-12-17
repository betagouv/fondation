import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import type { CourtOfCassationPosition } from '../../../shared/court-of-cassation-position.enum';
import { type CourtOfCassationPool, courtOfCassationPoolsOf, pooled } from '../../domain/pool';

@Injectable()
export class CourtApplicationsFinder {
  constructor(private readonly db: Db) {}

  /**
   * the applications of the pool of each court asked, by its code: a court without any is left out
   *
   * @param query.on the day the caller reads, so that one response does not mix two days around midnight
   */
  async countsByCourt(query: { courtIds: readonly string[]; on: DateOnly }): Promise<Map<string, number>> {
    assertPgParams(query.courtIds);
    const pool = await this.pool({ courtId: { in: [...query.courtIds] } }, query.on);

    return counted(Map.groupBy(pool, ({ courtId }) => courtId!));
  }

  async courtOfCassationPools(query: {
    on: DateOnly;
  }): Promise<Map<CourtOfCassationPosition, CourtOfCassationPool[]>> {
    const pool = await this.pool({ position: { not: null } }, query.on);

    return courtOfCassationPoolsOf(
      pool.map(({ position, positionChamber }) => ({ chamber: positionChamber, position: position! })),
    );
  }

  /**
   * read one by one rather than grouped: whether the nomination of its magistrat closed an application is a rule of the
   * domain, not of SQL
   */
  private async pool(where: Prisma.ApplicationWhereInput, on: DateOnly) {
    const applications = await this.db.tx.application.findMany({
      select: {
        courtId: true,
        magistrat: { select: { nominationDate: true } },
        position: true,
        positionChamber: true,
        positionProfiled: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.ApplicationSelect,
      where,
    });
    return pooled(
      applications.map((application) => ({
        ...application,
        magistratNominatedOn: DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
      })),
      on,
    );
  }
}

function counted<Key>(groups: Map<Key, unknown[]>): Map<Key, number> {
  return new Map(groups.entries().map(([key, applications]) => [key, applications.length]));
}
