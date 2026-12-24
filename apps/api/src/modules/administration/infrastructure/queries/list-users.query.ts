import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { assertIsDefined } from '../../../../utils/is-defined';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { AdminUserRoleEnum } from '../../../shared/admin-user-role.enum';
import { prismaGenderEnumToGenderEnum } from '../../../shared/mappers/gender-enum.mapper';
import { prismaRoleEnumToRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { USER_STATUSES, UserStatus, userStatusOf } from '../../../shared/user-status.enum';
import { AdminUserRole } from '../../domain/admin-user-role';
import { adminUserRoleEnumToFonctionAuCsm, adminUserRoleEnumToIdentityRoles } from '../../domain/user-enum';
import { ListUsersQueryDto, servedAdminUserRole, ServedAdminUserRoleSchema } from '../dto/administration.dto';

@Injectable()
export class ListUsersQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    search?: string;
    roles?: AdminUserRoleEnum[];
    statuses?: UserStatus[];
    sorting: Sortable<ListUsersQueryDto>;
    pagination: Pagination;
  }): Promise<PaginatedAdminUserListItemDto> {
    const roles: Prisma.UserWhereInput[] | undefined = query.roles?.map((role) => {
      const idRoles = adminUserRoleEnumToIdentityRoles(role);
      return {
        OR: idRoles.length > 1 ? idRoles.map((role) => ({ role })) : undefined,
        role: idRoles.length === 1 ? idRoles[0] : undefined,
        fonctionAuCsm: adminUserRoleEnumToFonctionAuCsm(role),
      } satisfies Prisma.UserWhereInput;
    });

    const whereRole: Prisma.UserWhereInput = roles
      ? roles.length === 1
        ? assertIsDefined(roles[0], 'no role condition available')
        : { OR: roles }
      : {};

    const statuses = new Set(query.statuses);
    const whereStatus: Prisma.UserWhereInput =
      statuses.size === 1 ? { deactivatedAt: statuses.has('ACTIVE') ? null : { not: null } } : {};

    const where: Prisma.UserWhereInput = {
      AND: [
        whereRole,
        whereStatus,
        {
          OR: query.search
            ? [
                { email: { contains: query.search, mode: 'insensitive' as const } },
                { firstName: { contains: query.search, mode: 'insensitive' as const } },
                { lastName: { contains: query.search, mode: 'insensitive' as const } },
              ]
            : undefined,
        },
      ],
    };

    const direction = query.sorting.sortDesc ? 'desc' : 'asc';
    const totalCount = await this.db.tx.user.count({ where });
    const items = await this.db.tx.user.findMany({
      orderBy: [{ lastName: direction }, { createdAt: 'asc' }],
      select: {
        deactivatedAt: true,
        email: true,
        firstName: true,
        gender: true,
        id: true,
        isAdmin: true,
        isTechnical: true,
        lastName: true,
        role: true,
        fonctionAuCsm: true,
      } satisfies Prisma.UserSelect,
      skip: (query.pagination.page - 1) * query.pagination.limit,
      take: query.pagination.limit,
      where,
    });

    return paginate({
      items: items.map(({ deactivatedAt, fonctionAuCsm, gender, role, ...u }) => ({
        ...u,
        role: servedAdminUserRole(
          AdminUserRole.from({ fonctionAuCsm, role: prismaRoleEnumToRoleEnum(role) }),
          prismaGenderEnumToGenderEnum(gender),
        ),
        status: userStatusOf({ deactivatedAt }),
      })),
      pagination: query.pagination,
      totalCount,
    });
  }
}

export class PaginatedAdminUserListItemDto extends createPaginatedZodDto(
  z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
    role: ServedAdminUserRoleSchema,
    isAdmin: z.boolean(),
    isTechnical: z.boolean(),
    status: z.enum(USER_STATUSES),
  }),
) {}
