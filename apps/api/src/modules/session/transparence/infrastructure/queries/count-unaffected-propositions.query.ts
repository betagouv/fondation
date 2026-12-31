import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { UnaffectedPropositionsFinder } from '../finders/unaffected-propositions.finder';

@Injectable()
export class CountUnaffectedPropositionsQuery {
  constructor(private readonly unaffectedPropositionsFinder: UnaffectedPropositionsFinder) {}

  async handle(query: {
    sessionId: string;
    propositionIds: readonly string[] | undefined;
  }): Promise<CountedUnaffectedPropositionsDto> {
    const { items } = await this.unaffectedPropositionsFinder.find({
      propositionIds: query.propositionIds,
      sessionId: query.sessionId,
    });

    return { count: items.length };
  }
}

export class CountedUnaffectedPropositionsDto extends createZodDto(z.object({ count: z.number() })) {}
