import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';

@Injectable()
export class ReportOwnersFinder {
  constructor(private readonly db: Db) {}

  /** The nomination file and the session of each report found, by its id */
  @Transactional()
  async find(query: {
    reportIds: readonly string[];
  }): Promise<Map<string, { nominationFileId: string; sessionId: string }>> {
    assertPgParams(query.reportIds);

    const reports = await this.db.tx.report.findMany({
      select: { id: true, nominationFileId: true, sessionId: true } satisfies Prisma.ReportSelect,
      where: { id: { in: [...query.reportIds] } },
    });

    return new Map(reports.map(({ id, ...owners }) => [id, owners]));
  }
}
