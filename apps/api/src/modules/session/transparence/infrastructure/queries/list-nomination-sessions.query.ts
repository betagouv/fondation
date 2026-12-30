import { Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../../framework/pagination';
import { Sortable } from '../../../../framework/sorting';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaTypeDeSaisineEnumToTypeDeSaisine } from '../../../../shared/mappers/type-de-saisine-enum.mapper';
import { TypeDeSaisineEnum } from '../../../../shared/type-de-saisine.enum';
import { ListGdsNominationSessionsQueryDto } from '../dtos/transparence-session.dto';
import { SessionsRestitueesFinder } from '../finders/sessions-restituees.finder';

const SESSION_STATUSES = ['TO_VALIDATE', 'READY', 'RESTITUE'] as const;
type SessionStatus = (typeof SESSION_STATUSES)[number];

@Injectable()
export class ListNominationSessionsQuery {
  constructor(
    private readonly db: Db,
    private readonly sessionsRestitueesFinder: SessionsRestitueesFinder,
  ) {}

  async handle(query: {
    search: string | null;
    typeDeSaisine: TypeDeSaisineEnum;
    formations: readonly FormationEnum[] | undefined;
    sorting: Sortable<ListGdsNominationSessionsQueryDto>;
    pagination: Pagination;
  }): Promise<ListedNominationSessionsDto> {
    const where: Prisma.SessionWhereInput = {
      deletedAt: null,
      archivedAt: null,
      typeDeSaisine: query.typeDeSaisine,
      ...(query.formations?.length && {
        formation: { in: [...query.formations] },
      }),
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
    };

    const direction = query.sorting.sortDesc ? ('desc' as const) : ('asc' as const);
    // the due date lives on the transparence, the session column of that name is deprecated and ignored by Prisma
    const orderBy: Prisma.SessionOrderByWithRelationInput[] =
      query.sorting.sortBy === 'dueDate'
        ? [{ transparenceGds: { dueDate: direction } }]
        : query.sorting.sortBy === 'date'
          ? [{ date: direction }]
          : [{ date: 'desc' as const }, { createdAt: 'asc' as const }];

    const [totalCount, sessions, restitueIds] = await this.db.withTransaction(async () => {
      const txCount = await this.db.tx.session.count({ where });
      const txSessions = await this.db.tx.session.findMany({
        where,
        orderBy,
        skip: (query.pagination.page - 1) * query.pagination.limit,
        take: query.pagination.limit,
        select: {
          id: true,
          name: true,
          formation: true,
          date: true,
          typeDeSaisine: true,
          validatedAt: true,

          transparenceGds: { select: { dueDate: true } },
        } satisfies Prisma.SessionSelect,
      });

      const txRestitueIds = await this.sessionsRestitueesFinder.sessionRestitueeIds({
        sessionIds: txSessions.map((s) => s.id),
      });

      return [txCount, txSessions, txRestitueIds];
    });

    const items = sessions.map((s) => ({
      id: s.id,
      name: s.name,
      formation: prismaFormationEnumToFormationEnum(s.formation),
      date: DateOnly.fromUtcDate(s.date).toJson(),
      dueDate: DateOnly.fromOptionalUtcDate(s.transparenceGds?.dueDate)?.toJson() ?? null,
      typeDeSaisine: prismaTypeDeSaisineEnumToTypeDeSaisine(s.typeDeSaisine),
      status: ListNominationSessionsQuery.computeStatus(s, restitueIds),
    }));

    return paginate({ items, totalCount, pagination: query.pagination });
  }

  private static computeStatus(
    session: { id: string; validatedAt: Date | null },
    restitueIds: ReadonlySet<string>,
  ): SessionStatus {
    if (!session.validatedAt) return 'TO_VALIDATE';
    if (restitueIds.has(session.id)) return 'RESTITUE';
    return 'READY';
  }
}

export class ListedNominationSessionsDto extends createPaginatedZodDto(
  z.object({
    id: z.string(),
    name: z.string(),
    formation: z.enum(FormationEnum),
    date: dateOnlyJsonSchema,
    dueDate: dateOnlyJsonSchema.nullable(),
    typeDeSaisine: z.enum(TypeDeSaisineEnum),
    status: z.enum(SESSION_STATUSES),
  }),
) {}
