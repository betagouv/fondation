import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { type PriorFollowUp, priorFollowUps } from '../../domain/prior-follow-ups';

// the suite antérieure of the magistrat proposed in each proposition, by proposition
@Injectable()
export class PriorFollowUpsFinder {
  constructor(
    private readonly db: Db,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async find(query: { propositionIds: readonly string[] }): Promise<Map<string, PriorFollowUp[]>> {
    const propositionsById = await this.sessions.internalFindPropositionsByIds(query);
    const magistratIds = [
      ...new Set(
        propositionsById
          .values()
          .flatMap(({ detectedMagistratId }) => (detectedMagistratId ? [detectedMagistratId] : [])),
      ),
    ];
    // the bloc counts all the observations of the magistrat in a session, those without a suite too
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        followUp: true,
        followUpComment: true,
        magistratId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { magistratId: { in: magistratIds } },
    });
    // a deleted session is left out by the finder, and its observations with it
    const sessions = await this.sessions.internalFindSessions({
      sessionIds: [
        ...new Set([
          ...propositionsById.values().map(({ sessionId }) => sessionId),
          ...observations.map(({ sessionId }) => sessionId),
        ]),
      ],
    });
    const propositionsByMagistrat = await this.sessions.internalFindMagistratsPropositions({ magistratIds });
    const outcomes = await this.sessions.internalFindPropositionOutcomes({
      propositionIds: new Set(
        propositionsByMagistrat.values().flatMap((proposed) => proposed.map(({ id }) => id)),
      ),
    });
    const observationsByMagistrat = Map.groupBy(
      observations.flatMap(({ sessionId, ...observation }) => {
        const session = sessions.get(sessionId);
        return session ? [{ ...observation, session }] : [];
      }),
      ({ magistratId }) => magistratId,
    );

    return new Map(
      query.propositionIds.map((propositionId) => {
        const proposition = propositionsById.get(propositionId);
        const session = proposition && sessions.get(proposition.sessionId);
        if (!proposition?.detectedMagistratId || !session) return [propositionId, []];

        return [
          propositionId,
          priorFollowUps({
            observations: observationsByMagistrat.get(proposition.detectedMagistratId) ?? [],
            propositions: (propositionsByMagistrat.get(proposition.detectedMagistratId) ?? []).map(
              (proposition) => ({
                ...proposition,
                outcome: outcomes.get(proposition.id) ?? null,
              }),
            ),
            session,
          }),
        ];
      }),
    );
  }
}
