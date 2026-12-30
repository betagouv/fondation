import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Db } from '../../../framework/database';
import { paginate, type Pagination } from '../../../framework/pagination';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { FormationEnum } from '../../../shared/formation.enum';
import type { ListedFollowedUpObservationsDto } from '../dtos/followed-up-observation.dto';
import {
  type FollowedUpObservationsFilters,
  FollowedUpObservationsFinder,
} from '../finders/followed-up-observations.finder';

import { toListedSessionObservation } from './list-session-observations.query';

@Injectable()
export class ListFollowedUpObservationsQuery {
  constructor(
    private readonly db: Db,
    private readonly followedUpObservations: FollowedUpObservationsFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async handle(query: {
    // each tab of the tracking lists one formation
    filters: FollowedUpObservationsFilters & { formation: FormationEnum };
    pagination: Pagination;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<ListedFollowedUpObservationsDto> {
    return this.db.withTransaction(async () => {
      const sorted = await this.followedUpObservations.find(query);

      const { limit, page } = query.pagination;
      const pageItems = sorted.slice((page - 1) * limit, page * limit);
      const propositions = await this.sessions.internalFindPropositionsByIds({
        propositionIds: pageItems.map(({ propositionId }) => propositionId),
      });
      const laterPropositions = await this.followedUpObservations.findLaterPropositions({
        observationIds: pageItems.map(({ id }) => id),
      });

      return paginate({
        items: pageItems.map((observation) => ({
          laterPropositions: (laterPropositions.get(observation.id) ?? []).map(
            ({ id, number, session, targetedGrade, targetedPoste }) => ({
              id,
              number,
              session: { date: session.date.toJson(), id: session.id, name: session.name },
              targeted: { grade: targetedGrade, poste: targetedPoste },
            }),
          ),
          observation: toListedSessionObservation(observation, propositions),
          session: {
            date: observation.session.date.toJson(),
            id: observation.session.id,
            name: observation.session.name,
            status: observation.session.status,
          },
          tracking: observation.tracking,
        })),
        pagination: query.pagination,
        totalCount: sorted.length,
      });
    });
  }
}
