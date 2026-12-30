import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { FINAL_DOC_PROPOSITION_OUTCOMES } from '../../domain/doc-proposition-outcome';

/** the propositions a validated procès-verbal acts with a final outcome: whether the proposition still holds one is for its session to tell */
@Injectable()
export class PropositionsInProcesVerbalFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(query: { propositionIds: Set<string> }): Promise<Set<string>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.procesVerbalProposition.findMany({
      distinct: ['propositionId'],
      select: { propositionId: true } satisfies Prisma.ProcesVerbalPropositionSelect,
      where: {
        propositionId: { in: [...query.propositionIds] },
        version: { validatedAt: { not: null } },
        outcome: { in: [...FINAL_DOC_PROPOSITION_OUTCOMES] },
      },
    });

    return new Set(
      propositions.flatMap(({ propositionId }) => (isDefined(propositionId) ? [propositionId] : [])),
    );
  }
}
