import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../framework/pagination';
import { ObservationService } from '../../../observation/observation.service';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { RoleEnum } from '../../../shared/role.enum';

import { MagistratPropositionSchema } from './list-magistrat-propositions.query';

@Injectable()
export class ListMagistratObservationsQuery {
  constructor(
    private readonly db: Db,
    private readonly observations: ObservationService,
    private readonly sessions: TransparenceService,
  ) {}

  async handle(query: {
    magistratId: string;
    pagination: Pagination;
    role: RoleEnum;
  }): Promise<ListedMagistratObservationsDto> {
    return this.db.withTransaction(async () => {
      const magistrat = await this.db.tx.magistrat.findUnique({
        select: { id: true } satisfies Prisma.MagistratSelect,
        where: { id: query.magistratId },
      });
      if (!magistrat) throw new NotFoundException();

      // a magistrat receives a handful of observations: sorting and paging them here costs nothing
      const observations = await this.observations.internalFindMagistratObservations(query);
      const sortedPropositionIds = await this.sessions.internalSortPropositions({
        propositionIds: [...new Set(observations.map(({ propositionId }) => propositionId))],
      });
      const observationsByPropositionId = Map.groupBy(observations, ({ propositionId }) => propositionId);
      const sorted = sortedPropositionIds.flatMap((id) => observationsByPropositionId.get(id) ?? []);
      const page = sorted.slice(
        (query.pagination.page - 1) * query.pagination.limit,
        query.pagination.page * query.pagination.limit,
      );

      const propositions = await this.sessions.internalHydratePropositions({
        propositionIds: page.map(({ propositionId }) => propositionId),
        role: query.role,
      });
      const propositionsById = new Map(propositions.map((proposition) => [proposition.id, proposition]));

      const items = page.flatMap((observation) => {
        const proposition = propositionsById.get(observation.propositionId);
        if (!proposition) return [];

        return [
          {
            dateReception: DateOnly.fromUtcDate(observation.dateReception).toJson(),
            id: observation.id,
            proposition,
          },
        ];
      });

      return paginate({ items, pagination: query.pagination, totalCount: sorted.length });
    });
  }
}

const MagistratObservationSchema = z.object({
  dateReception: dateOnlyJsonSchema,
  id: z.string(),
  proposition: MagistratPropositionSchema,
});

export class ListedMagistratObservationsDto extends createPaginatedZodDto(MagistratObservationSchema) {}
