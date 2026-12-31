import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../../framework/pagination';
import { Sortable } from '../../../../framework/sorting';
import { FormationEnum } from '../../../../shared/formation.enum';
import {
  ProposingAuthorityEnum,
  ProposingAuthorityEnumLabels,
} from '../../../../shared/proposing-authority.enum';
import { isSecretariat, roleToFormation, type RoleEnum } from '../../../../shared/role.enum';
import {
  TypeDeSaisineEnum,
  TypeDeSaisineEnumLabels,
  typeDeSaisineProposingAuthority,
} from '../../../../shared/type-de-saisine.enum';
import { ListArchivedSessionsQueryDto } from '../dtos/transparence-session.dto';

@Injectable()
export class ListArchivedSessionsQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    formations: readonly FormationEnum[] | undefined;
    pagination: Pagination;
    role: RoleEnum;
    search: string | null;
    sorting: Sortable<ListArchivedSessionsQueryDto>;
    typeDeSaisine: TypeDeSaisineEnum;
  }): Promise<ListedArchivedSessionsDto> {
    const allowed = roleToFormation(query.role);
    const requested = query.formations?.length ? { in: [...query.formations] } : undefined;

    const where: Prisma.SessionWhereInput = {
      archivedAt: { not: null },
      deletedAt: null,
      formation: allowed ?? requested,
      typeDeSaisine: query.typeDeSaisine,
      ...(!isSecretariat(query.role) && { affectationVersions: { some: { statut: 'PUBLIEE' } } }),
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
    };

    const direction = query.sorting.sortDesc ? ('desc' as const) : ('asc' as const);
    const orderBy: Prisma.SessionOrderByWithRelationInput[] = [
      query.sorting.sortBy === 'date'
        ? { date: direction }
        : { archivedAt: query.sorting.sortBy ? direction : 'desc' },
      { createdAt: 'asc' },
    ];

    const totalCount = await this.db.tx.session.count({ where });
    const sessions = await this.db.tx.session.findMany({
      orderBy,
      select: {
        archivedAt: true,
        date: true,
        formation: true,
        id: true,
        name: true,
        typeDeSaisine: true,
      } satisfies Prisma.SessionSelect,
      skip: (query.pagination.page - 1) * query.pagination.limit,
      take: query.pagination.limit,
      where,
    });

    const items = sessions.map((s) => {
      const typeDeSaisine = s.typeDeSaisine;
      const proposingAuthority = typeDeSaisineProposingAuthority[typeDeSaisine];

      return {
        archivedAt: s.archivedAt!.toISOString(),
        date: DateOnly.fromUtcDate(s.date).toJson(),
        formation: s.formation,
        id: s.id,
        name: s.name,
        proposingAuthority: {
          id: proposingAuthority,
          label: ProposingAuthorityEnumLabels[proposingAuthority],
        },
        typeDeSaisine: { id: typeDeSaisine, label: TypeDeSaisineEnumLabels[typeDeSaisine] },
      };
    });

    return paginate({ items, pagination: query.pagination, totalCount });
  }
}

export class ListedArchivedSessionsDto extends createPaginatedZodDto(
  z.object({
    archivedAt: z.iso.datetime(),
    date: dateOnlyJsonSchema,
    formation: z.enum(FormationEnum),
    id: z.string(),
    name: z.string(),
    proposingAuthority: z.object({ id: z.enum(ProposingAuthorityEnum), label: z.string() }),
    typeDeSaisine: z.object({ id: z.enum(TypeDeSaisineEnum), label: z.string() }),
  }),
) {}
