import assert from 'node:assert';

import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { unaccent } from '../../../../utils/unaccent';
import { Db } from '../../../framework/database';
import type { MagistratProfile } from '../../../magistrat/infrastructure/finders/magistrat-profiles.finder';
import { MagistratService } from '../../../magistrat/magistrat.service';
import type { MagistratProposition } from '../../../session/transparence/infrastructure/finders/hydrated-propositions.finder';
import type { SessionStatus } from '../../../session/transparence/infrastructure/finders/session-statuses.finder';
import type { FoundNominationSession } from '../../../session/transparence/infrastructure/finders/transparence-session.finder';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { FormationEnum } from '../../../shared/formation.enum';
import {
  laterPropositions,
  type ObservationBlockTrackingStatus,
  sessionYear,
  sortBySessionThenObservationBlock,
  UNTRACKED_BLOCK,
} from '../../domain/observation-block';
import type { ObservationFollowUpEnum } from '../../domain/observation-follow-up';

export type FollowedUpObservationsFilters = {
  followUps: readonly (ObservationFollowUpEnum | null)[];
  // the formation of the session; null keeps both
  formation: FormationEnum | null;
  search: string | null;
  sessionStatuses: readonly SessionStatus[];
  sessionYears: readonly number[];
  trackingStatuses: readonly ObservationBlockTrackingStatus[];
};

export type FollowedUpObservation = {
  dateReception: Date;
  followUp: ObservationFollowUpEnum;
  followUpComment: string | null;
  id: string;
  magistratId: string;
  observant: MagistratProfile;
  propositionId: string;
  session: FoundNominationSession & { status: SessionStatus };
  sessionId: string;
  // shared by every observation of the bloc d'observations
  tracking: { comment: string | null; status: ObservationBlockTrackingStatus };
};

const blockKey = ({ magistratId, sessionId }: { magistratId: string; sessionId: string }) =>
  `${sessionId}:${magistratId}`;

// the observations with a suite, in the order of the tracking table: the table pages them, the export writes
// them all
@Injectable()
export class FollowedUpObservationsFinder {
  constructor(
    private readonly db: Db,
    private readonly magistrats: MagistratService,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async find(query: {
    filters: FollowedUpObservationsFilters;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<FollowedUpObservation[]> {
    // only the observations with a suite are listed: a few per session, filtered and sorted here so that
    // the bloc ordering stays in one pure function
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        followUp: true,
        followUpComment: true,
        id: true,
        magistratId: true,
        propositionId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { followUp: { not: null } },
    });
    const sessionIds = [...new Set(observations.map(({ sessionId }) => sessionId))];
    const sessions = await this.sessions.internalFindSessions({ sessionIds });
    const statuses = await this.sessions.internalFindSessionStatuses({ sessionIds });
    const observants = await this.magistrats.internalFindMagistratProfiles({
      magistratIds: [...new Set(observations.map(({ magistratId }) => magistratId))],
    });
    const trackings = await this.db.tx.observationBlockTracking.findMany({
      select: {
        comment: true,
        magistratId: true,
        sessionId: true,
        status: true,
      } satisfies Prisma.ObservationBlockTrackingSelect,
      where: { sessionId: { in: sessionIds } },
    });
    const trackingByBlock = new Map(
      trackings.map(({ comment, magistratId, sessionId, status }) => [
        blockKey({ magistratId, sessionId }),
        { comment, status },
      ]),
    );

    const { filters } = query;
    const followUps = new Set(filters.followUps);
    const sessionStatuses = new Set(filters.sessionStatuses);
    const sessionYears = new Set(filters.sessionYears);
    const trackingStatuses = new Set(filters.trackingStatuses);
    const search = unaccent(filters.search ?? '').toLowerCase();
    const matching = observations.flatMap(({ followUp, ...observation }) => {
      // a deleted session is left out by the finder, and its observations with it
      const session = sessions.get(observation.sessionId);
      if (!session || !followUp) return [];
      if (filters.formation && session.formation !== filters.formation) return [];
      const status = statuses.get(observation.sessionId);
      assert.ok(status, `no status for the session ${observation.sessionId}`);
      const observant = observants.get(observation.magistratId);
      assert.ok(observant, `no profile for the observant ${observation.magistratId}`);
      const tracking = trackingByBlock.get(blockKey(observation)) ?? UNTRACKED_BLOCK;

      if (followUps.size && !followUps.has(followUp)) return [];
      if (sessionStatuses.size && !sessionStatuses.has(status)) return [];
      if (sessionYears.size && !sessionYears.has(sessionYear(session))) return [];
      if (trackingStatuses.size && !trackingStatuses.has(tracking.status)) return [];
      if (search && !unaccent(observant.name).toLowerCase().includes(search)) return [];
      return [{ ...observation, followUp, observant, session: { ...session, status }, tracking }];
    });

    const sortedPropositionIds = await this.sessions.internalSortPropositions({
      propositionIds: [...new Set(matching.map(({ propositionId }) => propositionId))],
    });
    const propositionRanks = new Map(sortedPropositionIds.map((id, rank) => [id, rank]));
    // most recent first unless the reception date is explicitly sorted ascending
    return sortBySessionThenObservationBlock(
      matching.map((observation) => ({
        ...observation,
        observantId: observation.magistratId,
        observantName: observation.observant.name,
        propositionRank: propositionRanks.get(observation.propositionId) ?? sortedPropositionIds.length,
        sessionDate: observation.session.date.toDate(),
      })),
      query.sortBy === 'dateReception' && !query.sortDesc ? 'asc' : 'desc',
    );
  }

  // the propositions where each observant is proposed in a session published after their bloc, by observation id
  async findLaterPropositions(query: {
    observationIds: readonly string[];
  }): Promise<Map<string, MagistratProposition[]>> {
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { id: { in: [...query.observationIds] } },
    });
    const magistratIds = [...new Set(observations.map(({ magistratId }) => magistratId))];
    const propositions = await this.sessions.internalFindMagistratsPropositions({ magistratIds });
    // the bloc counts all the observations of the observant in the session, those without a suite too
    const blocks = await this.db.tx.observation.groupBy({
      _max: { dateReception: true },
      by: ['magistratId', 'sessionId'],
      where: {
        magistratId: { in: magistratIds },
        sessionId: { in: [...new Set(observations.map(({ sessionId }) => sessionId))] },
      },
    });
    const lastReceptionByBlock = new Map(
      blocks.map(({ _max, magistratId, sessionId }) => [
        blockKey({ magistratId, sessionId }),
        _max.dateReception,
      ]),
    );

    return new Map(
      observations.map((observation) => {
        // a bloc emptied between the two reads falls back on the observation itself
        const lastReception = lastReceptionByBlock.get(blockKey(observation)) ?? observation.dateReception;
        return [
          observation.id,
          laterPropositions(
            { lastReception, sessionId: observation.sessionId },
            propositions.get(observation.magistratId) ?? [],
          ),
        ];
      }),
    );
  }
}
