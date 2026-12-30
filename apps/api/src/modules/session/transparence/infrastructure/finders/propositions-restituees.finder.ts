import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DocsService } from '../../../../docs/docs.service';
import { Db } from '../../../../framework/database';
import { PropositionOutcome, type PropositionOutcomeEnum } from '../../../../shared/proposition-outcome.enum';

/** a proposition is restituée once a validated procès-verbal acts it and it still holds a final outcome */
@Injectable()
export class PropositionsRestitueesFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
  ) {}

  @Transactional()
  async find(query: { propositionIds: ReadonlySet<string> }): Promise<Set<string>> {
    if (query.propositionIds.size === 0) return new Set();
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, outcome: true } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });
    return this.restitueAmong(propositions);
  }

  /** sessions with every proposition restituée are left out */
  @Transactional()
  async remainingPropositionsCountBySession(query: {
    sessionIds: readonly string[];
  }): Promise<Map<string, number>> {
    if (query.sessionIds.length === 0) return new Map();
    assertPgParams(query.sessionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, outcome: true, sessionId: true } satisfies Prisma.PropositionSelect,
      where: { sessionId: { in: [...query.sessionIds] } },
    });
    const propositionRestitueeIds = await this.restitueAmong(propositions);

    const remaining = new Map<string, number>();
    for (const proposition of propositions) {
      if (propositionRestitueeIds.has(proposition.id)) continue;
      remaining.set(proposition.sessionId, (remaining.get(proposition.sessionId) ?? 0) + 1);
    }
    return remaining;
  }

  private async restitueAmong(
    propositions: readonly { id: string; outcome: PropositionOutcomeEnum | null }[],
  ): Promise<Set<string>> {
    const finalPropositionIds = new Set(
      propositions.filter(({ outcome }) => PropositionOutcome.isFinal(outcome)).map(({ id }) => id),
    );
    if (finalPropositionIds.size === 0) return new Set();

    return this.docs.internalFindPropositionsInProcesVerbal({ propositionIds: finalPropositionIds });
  }
}
