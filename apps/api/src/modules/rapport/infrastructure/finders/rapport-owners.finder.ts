import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';

@Injectable()
export class RapportOwnersFinder {
  constructor(private readonly db: Db) {}

  /** The nomination file and the session of each rapport found, by its id */
  @Transactional()
  async find(query: {
    rapportIds: readonly string[];
  }): Promise<Map<string, { nominationFileId: string; sessionId: string }>> {
    assertPgParams(query.rapportIds);

    const rapports = await this.db.tx.rapport.findMany({
      select: { id: true, nominationFileId: true, sessionId: true } satisfies Prisma.RapportSelect,
      where: { id: { in: [...query.rapportIds] } },
    });

    return new Map(rapports.map(({ id, ...owners }) => [id, owners]));
  }
}
