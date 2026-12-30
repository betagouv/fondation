import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';

export type PropositionProgress = {
  /** a rapporteur in any version of the affectations, published or not */
  hasAnyRapporteur: boolean;
  hasOutcome: boolean;
  /** a rapporteur in the given version of the affectations */
  isAffected: boolean;
};

@Injectable()
export class PropositionsProgressFinder {
  constructor(private readonly db: Db) {}

  async find(query: {
    affectationVersionId: string;
    propositionIds: readonly string[];
  }): Promise<Map<string, PropositionProgress>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: {
        id: true,
        outcome: true,
        rapporteurIds: { select: { versionId: true } },
      } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });

    return new Map(
      propositions.map(({ id, outcome, rapporteurIds }) => [
        id,
        {
          hasAnyRapporteur: rapporteurIds.length > 0,
          hasOutcome: outcome !== null,
          isAffected: rapporteurIds.some(({ versionId }) => versionId === query.affectationVersionId),
        },
      ]),
    );
  }
}
