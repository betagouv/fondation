import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import {
  APPEL_A_CANDIDATURES_STATUSES,
  APPEL_A_CANDIDATURES_TYPES,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
  appelACandidaturesStatusOf,
  appelACandidaturesTypeOf,
} from '../../domain/appel-a-candidatures';
import { type AppelACandidaturesPeriod, periodOf, yearsOf } from '../../domain/appel-a-candidatures-period';
import {
  type AppelACandidaturesSortableColumn,
  sortedAppels,
} from '../../domain/appel-a-candidatures-sorting';
import { activeCandidatureCountsBy } from '../../domain/listed-candidature';
import {
  appelACandidaturesSchema,
  appelACandidaturesStatusSchema,
  appelACandidaturesTypeSchema,
} from '../appel-a-candidatures.dto';

import {
  APPEL_SELECT,
  CHANGE_SELECT,
  COUNTED_CANDIDATURE_SELECT,
  appelDtoOf,
  appelOf,
} from './appel-a-candidatures-item';

@Injectable()
export class ListAppelsACandidaturesQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen appels a year, sorted and split by the rules of the domain */
  @Transactional()
  async handle(query: {
    actor: { isAdmin: boolean };
    pagination: Pagination;
    period: AppelACandidaturesPeriod;
    sorting: Sortable<AppelACandidaturesSortableColumn>;
    statuses: readonly AppelACandidaturesStatus[];
    types: readonly AppelACandidaturesType[];
    years: readonly number[];
  }): Promise<ListedAppelsACandidaturesDto> {
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const rows = await this.db.tx.appelACandidatures.findMany({
      select: APPEL_SELECT satisfies Prisma.AppelACandidaturesSelect,
    });
    const creations = await this.db.tx.appelACandidaturesChange.findMany({
      select: { appelId: true, at: true } satisfies Prisma.AppelACandidaturesChangeSelect,
      where: { action: 'CREATED' },
    });
    const createdAtOf = new Map(creations.map(({ appelId, at }) => [appelId, at]));
    const appels = rows
      .map((row) => ({ ...appelOf(row), createdAt: createdAtOf.get(row.id) ?? row.createdOn }))
      .filter((appel) => periodOf(appel, today) === query.period);
    // an empty filter keeps every value
    const listed = sortedAppels(
      appels
        .filter(
          (appel) =>
            query.years.length === 0 || yearsOf(appel, today).some((year) => query.years.includes(year)),
        )
        .filter((appel) => query.statuses.length === 0 || query.statuses.includes(appel.status))
        .filter((appel) => query.types.length === 0 || query.types.includes(appel.type)),
      query.sorting,
    );

    const page = pageOf(listed, query.pagination);
    const changes = await this.db.tx.appelACandidaturesChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: CHANGE_SELECT satisfies Prisma.AppelACandidaturesChangeSelect,
      where: { appelId: { in: page.map(({ id }) => id) } },
    });
    const edited = await this.db.tx.appelACandidaturesDocument.findMany({
      select: { appelId: true } satisfies Prisma.AppelACandidaturesDocumentSelect,
      where: { appelId: { in: page.map(({ id }) => id) }, html: { not: null } },
    });
    const activeCandidatureCounts = activeCandidatureCountsBy(
      await this.db.tx.candidature.findMany({
        select: COUNTED_CANDIDATURE_SELECT satisfies Prisma.CandidatureSelect,
        where: { appelId: { in: page.map(({ id }) => id) } },
      }),
      ({ appelId }) => appelId,
      today,
    );

    return {
      ...paginate({
        items: page.map((appel) =>
          appelDtoOf({
            activeCandidatureCount: activeCandidatureCounts.get(appel.id) ?? 0,
            actor: query.actor,
            appel,
            changes: changes.filter(({ appelId }) => appelId === appel.id),
            isDocumentEdited: edited.some(({ appelId }) => appelId === appel.id),
            today,
          }),
        ),
        pagination: query.pagination,
        totalCount: listed.length,
      }),
      statuses: APPEL_A_CANDIDATURES_STATUSES.map(appelACandidaturesStatusOf),
      types: APPEL_A_CANDIDATURES_TYPES.map(appelACandidaturesTypeOf),
      // the current year stays offered even before its first appel
      years: [
        ...new Set([today.toJson().year, ...appels.flatMap((appel) => yearsOf(appel, today))]),
      ].toSorted((a, b) => b - a),
    };
  }
}

export class ListedAppelsACandidaturesDto extends createPaginatedZodDto(
  appelACandidaturesSchema,
  z.object({
    statuses: z.array(appelACandidaturesStatusSchema),
    types: z.array(appelACandidaturesTypeSchema),
    /** the years with an appel in the period, the most recent first */
    years: z.array(z.number().int()),
  }),
) {}
