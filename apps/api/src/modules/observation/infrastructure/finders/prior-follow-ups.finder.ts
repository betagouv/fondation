import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { ObservationFollowUpEnum } from '../../domain/observation-follow-up';
import { priorFollowUps } from '../../domain/prior-follow-ups';

// the suite antérieure of the magistrat proposed in each dossier, by dossier
@Injectable()
export class PriorFollowUpsFinder {
  constructor(
    private readonly db: Db,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async find(query: {
    nominationFileIds: readonly string[];
  }): Promise<Map<string, ObservationFollowUpEnum[]>> {
    const files = await this.sessions.internalFindNominationFilesByIds(query);
    const magistratIds = [
      ...new Set(
        files
          .values()
          .flatMap(({ detectedMagistratId }) => (detectedMagistratId ? [detectedMagistratId] : [])),
      ),
    ];
    // the bloc counts all the observations of the magistrat in a session, those without a suite too
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        followUp: true,
        magistratId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { magistratId: { in: magistratIds } },
    });
    // a deleted session is left out by the finder, and its observations with it
    const sessions = await this.sessions.internalFindSessions({
      sessionIds: [
        ...new Set([
          ...files.values().map(({ sessionId }) => sessionId),
          ...observations.map(({ sessionId }) => sessionId),
        ]),
      ],
    });
    const propositions = await this.sessions.internalFindMagistratsPropositions({ magistratIds });
    const outcomes = await this.sessions.internalFindNominationFileOutcomes({
      nominationFileIds: new Set(propositions.values().flatMap((proposed) => proposed.map(({ id }) => id))),
    });
    const observationsByMagistrat = Map.groupBy(
      observations.flatMap(({ sessionId, ...observation }) => {
        const session = sessions.get(sessionId);
        return session ? [{ ...observation, session }] : [];
      }),
      ({ magistratId }) => magistratId,
    );

    return new Map(
      query.nominationFileIds.map((nominationFileId) => {
        const file = files.get(nominationFileId);
        const session = file && sessions.get(file.sessionId);
        if (!file?.detectedMagistratId || !session) return [nominationFileId, []];

        return [
          nominationFileId,
          priorFollowUps({
            observations: observationsByMagistrat.get(file.detectedMagistratId) ?? [],
            propositions: (propositions.get(file.detectedMagistratId) ?? []).map((proposition) => ({
              ...proposition,
              outcome: outcomes.get(proposition.id) ?? null,
            })),
            session,
          }),
        ];
      }),
    );
  }
}
