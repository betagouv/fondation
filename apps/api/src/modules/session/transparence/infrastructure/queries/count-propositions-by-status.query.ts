import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { countPropositionsByStatusRawQuery } from '../../../../../generated/prisma/sql';
import { Db } from '../../../../framework/database';
import { PropositionOutcome } from '../../../../shared/proposition-outcome.enum';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';

@Injectable()
export class CountPropositionsByStatusQuery {
  constructor(
    private readonly db: Db,
    private readonly versionFinder: AffectationVersionFinder,
  ) {}

  async handle(query: { sessionId: string }): Promise<PropositionsStatusCountDto> {
    const [counts] = await this.db.withTransaction(async () => {
      const version = await this.versionFinder.last({ sessionId: query.sessionId });

      return this.db.tx.$queryRawTyped(
        countPropositionsByStatusRawQuery(
          query.sessionId,
          version.optionalId ?? null,
          PropositionOutcome.nonFinalOutcomes(),
          PropositionOutcome.finalOutcomes(),
        ),
      );
    });

    return PropositionsStatusCountDto.schema.parse(counts);
  }
}

export class PropositionsStatusCountDto extends createZodDto(
  z.object({
    unaffected: z.number(),
    inProgress: z.number(),
    withOutcome: z.number(),
    total: z.number(),
    missingEvaluation: z.number(),
    missingEvaluationWithComment: z.number(),
  }),
) {}
