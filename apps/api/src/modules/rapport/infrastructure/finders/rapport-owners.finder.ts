import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';

@Injectable()
export class RapportOwnersFinder {
  constructor(private readonly db: Db) {}

  /** The proposition and the session of each rapport found, by its id */
  @Transactional()
  async find(query: {
    rapportIds: readonly string[];
  }): Promise<Map<string, { propositionId: string; sessionId: string }>> {
    assertPgParams(query.rapportIds);

    const rapports = await this.db.tx.rapport.findMany({
      select: { id: true, propositionId: true, sessionId: true } satisfies Prisma.RapportSelect,
      where: { id: { in: [...query.rapportIds] } },
    });

    return new Map(rapports.map(({ id, ...owners }) => [id, owners]));
  }
}
