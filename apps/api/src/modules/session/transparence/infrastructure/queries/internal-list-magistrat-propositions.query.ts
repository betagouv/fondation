import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { paginate, Pagination } from '../../../../framework/pagination';
import type { RoleEnum } from '../../../../shared/role.enum';
import { HydratedPropositionsFinder } from '../finders/hydrated-propositions.finder';

@Injectable()
export class InternalListMagistratPropositionsQuery {
  constructor(
    private readonly db: Db,
    private readonly hydratedPropositions: HydratedPropositionsFinder,
  ) {}

  @Transactional()
  async handle(query: { magistratId: string; pagination: Pagination; role: RoleEnum }) {
    const where = { detectedMagistratId: query.magistratId, session: { deletedAt: null } };
    const totalCount = await this.db.tx.proposition.count({ where });
    const page = await this.db.tx.proposition.findMany({
      orderBy: [{ session: { date: 'desc' } }, { number: { nulls: 'last', sort: 'asc' } }],
      select: { id: true } satisfies Prisma.PropositionSelect,
      skip: (query.pagination.page - 1) * query.pagination.limit,
      take: query.pagination.limit,
      where,
    });

    const propositions = await this.hydratedPropositions.hydrate({
      propositionIds: page.map(({ id }) => id),
      role: query.role,
    });

    return paginate({ items: propositions, pagination: query.pagination, totalCount });
  }
}
