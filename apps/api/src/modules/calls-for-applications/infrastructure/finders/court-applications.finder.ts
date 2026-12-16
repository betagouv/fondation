import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import { pooled } from '../../domain/pool';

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
    // read one by one rather than grouped: whether the nomination of its magistrat closed an application is a rule of
    // the domain, not of SQL
    const applications = await this.db.tx.application.findMany({
      select: {
        courtId: true,
        magistrat: { select: { nominationDate: true } },
        magistratId: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.ApplicationSelect,
      where: { courtId: { in: [...query.courtIds] } },
    });
    const pool = pooled(
      applications.map((application) => ({
        ...application,
        magistratNominatedOn: DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
      })),
      query.on,
    );

    return new Map(
      Map.groupBy(pool, ({ courtId }) => courtId!)
        .entries()
        .map(([courtId, ofCourt]) => [courtId, ofCourt.length]),
    );
  }
}
