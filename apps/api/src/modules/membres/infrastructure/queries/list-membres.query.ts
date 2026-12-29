import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { listMembresRawQuery } from '../../../../generated/prisma/sql';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../framework/pagination';
import { roleEnumToPrismaRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { USER_STATUSES, UserStatus, userStatusOf } from '../../../shared/user-status.enum';
import {
  ExcludedJuridictionsSchema,
  isMembre,
  MembreFormation,
  membreFormationOf,
  MembreFormationSchema,
  membreRolesOf,
} from '../membre.utils';

@Injectable()
export class ListMembresQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    pagination: Pagination;
    formations: readonly MembreFormation[] | undefined;
    search: string | undefined;
    sortBy: 'firstName' | 'lastName' | undefined;
    sortDirection: 'asc' | 'desc' | undefined;
    statuses: readonly UserStatus[];
  }): Promise<PaginatedMembreListItemDto> {
    const includesActive = query.statuses.includes('ACTIVE');
    const includesDeactivated = query.statuses.includes('DEACTIVATED');

    const roles = membreRolesOf(query.formations ?? []).map(roleEnumToPrismaRoleEnum);

    const totalCount = await this.db.tx.user.count({
      where: {
        deactivatedAt:
          includesActive === includesDeactivated ? undefined : includesActive ? null : { not: null },
        OR: query.search
          ? [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ]
          : undefined,
        role: { in: roles },
      },
    });

    const items = await this.db.tx.$queryRawTyped(
      listMembresRawQuery(
        roles,
        query.search || null,
        query.sortBy || null,
        query.sortDirection || null,
        query.pagination.limit,
        (query.pagination.page - 1) * query.pagination.limit,
        includesActive,
        includesDeactivated,
      ),
    );

    return paginate({
      items: items.filter(isMembre).map(({ deactivatedAt, excludedJuridictions, role, ...membre }) => ({
        ...membre,
        excludedJuridictions: ExcludedJuridictionsSchema.parse(excludedJuridictions),
        formation: membreFormationOf(role),
        status: userStatusOf({ deactivatedAt }),
      })),
      pagination: query.pagination,
      totalCount,
    });
  }
}

const MembreListItemDtoSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  formation: MembreFormationSchema,
  excludedJuridictions: ExcludedJuridictionsSchema,
  status: z.enum(USER_STATUSES),
});

export class PaginatedMembreListItemDto extends createPaginatedZodDto(MembreListItemDtoSchema) {}
