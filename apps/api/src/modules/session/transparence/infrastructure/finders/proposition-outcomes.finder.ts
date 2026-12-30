import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';
import type { PropositionOutcomeEnum } from '../../../../shared/proposition-outcome.enum';

@Injectable()
export class PropositionOutcomesFinder {
  constructor(private readonly db: Db) {}

  async find(query: {
    propositionIds: ReadonlySet<string>;
  }): Promise<Map<string, PropositionOutcomeEnum | null>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, outcome: true } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });

    return new Map(propositions.map(({ id, outcome }) => [id, outcome] as const));
  }

  async bySession(query: { sessionId: string }): Promise<Map<string, PropositionOutcomeEnum | null>> {
    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, outcome: true } satisfies Prisma.PropositionSelect,
      where: { sessionId: query.sessionId },
    });

    return new Map(propositions.map(({ id, outcome }) => [id, outcome] as const));
  }
}
