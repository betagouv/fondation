import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { PropositionsRestitueesFinder } from './propositions-restituees.finder';

@Injectable()
export class SessionsRestitueesFinder {
  constructor(private readonly propositionsRestituees: PropositionsRestitueesFinder) {}

  @Transactional()
  async sessionRestitueeIds(query: { sessionIds: readonly string[] }): Promise<Set<string>> {
    const remaining = await this.propositionsRestituees.remainingPropositionsCountBySession(query);

    return new Set(query.sessionIds.filter((sessionId) => !remaining.has(sessionId)));
  }

  @Transactional()
  async remainingPropositionsCount(query: { sessionId: string }): Promise<number> {
    const remaining = await this.propositionsRestituees.remainingPropositionsCountBySession({
      sessionIds: [query.sessionId],
    });

    return remaining.get(query.sessionId) ?? 0;
  }
}
