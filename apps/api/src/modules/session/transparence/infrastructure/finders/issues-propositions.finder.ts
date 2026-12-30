import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';
import type { IssuePropositionEnum } from '../../../../shared/issue-proposition.enum';

@Injectable()
export class IssuesPropositionsFinder {
  constructor(private readonly db: Db) {}

  async find(query: {
    propositionIds: ReadonlySet<string>;
  }): Promise<Map<string, IssuePropositionEnum | null>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, issue: true } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });

    return new Map(propositions.map(({ id, issue }) => [id, issue] as const));
  }

  async bySession(query: { sessionId: string }): Promise<Map<string, IssuePropositionEnum | null>> {
    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, issue: true } satisfies Prisma.PropositionSelect,
      where: { sessionId: query.sessionId },
    });

    return new Map(propositions.map(({ id, issue }) => [id, issue] as const));
  }
}
