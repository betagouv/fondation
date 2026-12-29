import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import { prismaRapportStateEnumToRapportState } from '../../../shared/mappers/rapport-statut.mapper';
import { noRapportStates, type RapportStateCounts } from '../../../shared/rapport-state.enum';

@Injectable()
export class MembreRapportStatesFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(query: {
    rapporteurId: string;
    sessionIds: readonly string[];
  }): Promise<Map<string, RapportStateCounts>> {
    assertPgParams(query.sessionIds);

    const groups = await this.db.tx.rapport.groupBy({
      _count: { _all: true },
      by: ['sessionId', 'state'],
      where: { isDeleted: false, rapporteurId: query.rapporteurId, sessionId: { in: [...query.sessionIds] } },
    });

    const countsBySession = new Map<string, RapportStateCounts>();
    for (const group of groups) {
      const counts = countsBySession.get(group.sessionId) ?? noRapportStates();
      counts[prismaRapportStateEnumToRapportState(group.state)] = group._count._all;
      countsBySession.set(group.sessionId, counts);
    }
    return countsBySession;
  }
}
