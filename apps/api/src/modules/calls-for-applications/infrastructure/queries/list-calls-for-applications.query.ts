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
  CALL_FOR_APPLICATIONS_STATUSES,
  CALL_FOR_APPLICATIONS_TYPES,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  callForApplicationsStatusOf,
  callForApplicationsTypeOf,
} from '../../domain/call-for-applications';
import { type CallForApplicationsPeriod, periodOf, yearsOf } from '../../domain/call-for-applications-period';
import {
  type CallForApplicationsSortableColumn,
  sortedCalls,
} from '../../domain/call-for-applications-sorting';
import { activeApplicationCountsBy } from '../../domain/listed-application';
import {
  callForApplicationsSchema,
  callForApplicationsStatusSchema,
  callForApplicationsTypeSchema,
} from '../call-for-applications.dto';

import {
  CALL_SELECT,
  CHANGE_SELECT,
  COUNTED_APPLICATION_SELECT,
  callDtoOf,
  callOf,
} from './call-for-applications-item';

@Injectable()
export class ListCallsForApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen calls a year, sorted and split by the rules of the domain */
  @Transactional()
  async handle(query: {
    actor: { isAdmin: boolean };
    pagination: Pagination;
    period: CallForApplicationsPeriod;
    sorting: Sortable<CallForApplicationsSortableColumn>;
    statuses: readonly CallForApplicationsStatus[];
    types: readonly CallForApplicationsType[];
    years: readonly number[];
  }): Promise<ListedCallsForApplicationsDto> {
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const rows = await this.db.tx.callForApplications.findMany({
      select: CALL_SELECT satisfies Prisma.CallForApplicationsSelect,
    });
    const creations = await this.db.tx.callForApplicationsChange.findMany({
      select: { at: true, callId: true } satisfies Prisma.CallForApplicationsChangeSelect,
      where: { action: 'CREATED' },
    });
    const createdAtOf = new Map(creations.map(({ at, callId }) => [callId, at]));
    const calls = rows
      .map((row) => ({ ...callOf(row), createdAt: createdAtOf.get(row.id) ?? row.createdOn }))
      .filter((call) => periodOf(call, today) === query.period);
    // an empty filter keeps every value
    const listed = sortedCalls(
      calls
        .filter(
          (call) =>
            query.years.length === 0 || yearsOf(call, today).some((year) => query.years.includes(year)),
        )
        .filter((call) => query.statuses.length === 0 || query.statuses.includes(call.status))
        .filter((call) => query.types.length === 0 || query.types.includes(call.type)),
      query.sorting,
    );

    const page = pageOf(listed, query.pagination);
    const changes = await this.db.tx.callForApplicationsChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: CHANGE_SELECT satisfies Prisma.CallForApplicationsChangeSelect,
      where: { callId: { in: page.map(({ id }) => id) } },
    });
    const edited = await this.db.tx.callForApplicationsDocument.findMany({
      select: { callId: true } satisfies Prisma.CallForApplicationsDocumentSelect,
      where: { callId: { in: page.map(({ id }) => id) }, html: { not: null } },
    });
    const activeApplicationCounts = activeApplicationCountsBy(
      await this.db.tx.application.findMany({
        select: COUNTED_APPLICATION_SELECT satisfies Prisma.ApplicationSelect,
        where: { callId: { in: page.map(({ id }) => id) } },
      }),
      ({ callId }) => callId,
      today,
    );

    return {
      ...paginate({
        items: page.map((call) =>
          callDtoOf({
            activeApplicationCount: activeApplicationCounts.get(call.id) ?? 0,
            actor: query.actor,
            call,
            changes: changes.filter(({ callId }) => callId === call.id),
            isDocumentEdited: edited.some(({ callId }) => callId === call.id),
            today,
          }),
        ),
        pagination: query.pagination,
        totalCount: listed.length,
      }),
      statuses: CALL_FOR_APPLICATIONS_STATUSES.map(callForApplicationsStatusOf),
      types: CALL_FOR_APPLICATIONS_TYPES.map(callForApplicationsTypeOf),
      // the current year stays offered even before its first call
      years: [...new Set([today.toJson().year, ...calls.flatMap((call) => yearsOf(call, today))])].toSorted(
        (a, b) => b - a,
      ),
    };
  }
}

export class ListedCallsForApplicationsDto extends createPaginatedZodDto(
  callForApplicationsSchema,
  z.object({
    statuses: z.array(callForApplicationsStatusSchema),
    types: z.array(callForApplicationsTypeSchema),
    /** the years with a call in the period, the most recent first */
    years: z.array(z.number().int()),
  }),
) {}
