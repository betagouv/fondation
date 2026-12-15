import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { findMagistratIdsMatchingSearchRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { listOf } from '../../../../utils/query-list';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { createSortableDto } from '../../../framework/sorting';
import { isOpenCourtHeadedByCsm } from '../../../shared/court';
import { APPLICATION_MAGISTRAT_STATUSES, type ApplicationMagistratStatus } from '../../domain/application';
import { courtLabelOf } from '../../domain/call-for-applications';
import {
  APPLICATION_SORT_FIELDS,
  type ApplicationSorting,
  applicationStateOf,
  magistratStatusOf,
  sortedApplications,
} from '../../domain/listed-application';
import { pooled } from '../../domain/pool';
import { APPLICATION_CALL_SELECT, applicationCallOf, applicationCallSchema } from '../application-call';
import {
  APPLICATION_MAGISTRAT_SELECT,
  applicationMagistratOf,
  applicationMagistratSchema,
} from '../application-magistrat';
import { applicationMagistratStatusSchema } from '../application-status.dto';

@Injectable()
export class ListPoolApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole, like the applications of a post of a call: a few dozen applications for a court */
  @Transactional()
  async handle(
    query: PoolQuery & { courtId: string; pagination: Pagination },
  ): Promise<ListedPoolApplicationsDto> {
    const now = this.clock.now();
    const court = await this.db.tx.jurisdiction.findUnique({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
      } satisfies Prisma.JurisdictionSelect,
      where: { codejur: query.courtId },
    });
    // the veille lists no other court: a link kept from a court since removed finds nothing
    if (!court || !isOpenCourtHeadedByCsm(court, now)) throw new NotFoundException();

    const applications = await this.db.tx.application.findMany({
      select: {
        call: { select: APPLICATION_CALL_SELECT },
        changedAt: true,
        id: true,
        magistrat: { select: APPLICATION_MAGISTRAT_SELECT },
        magistratId: true,
        magistratStatus: true,
        replacedAt: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.ApplicationSelect,
      where: { courtId: query.courtId },
    });
    const today = DateOnly.fromInstantInParis(now);
    const pool = sortedApplications(
      pooled(
        applications.map((application) => ({
          ...application,
          magistratNominatedOn: DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
        })),
        today,
      ),
      query.sorting,
    );

    const searched = await this.searched(pool, query.search);
    const { counts, matching } = facetedRows(searched, { magistratStatus: query.magistratStatuses }, () => ({
      magistratStatus: (application) => [application.magistratStatus],
    }));

    return {
      ...paginate({
        items: pageOf(matching, query.pagination).map((application) => ({
          call: applicationCallOf(application.call),
          id: application.id,
          magistrat: applicationMagistratOf(application.magistrat),
          magistratStatus: magistratStatusOf(application.magistratStatus),
          modifiedOn:
            applicationStateOf(application, application.magistratNominatedOn, today).modifiedOn?.toJson() ??
            null,
          submittedOn: DateOnly.fromInstantInParis(application.submittedAt).toJson(),
        })),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      applicationCount: pool.length,
      court: { id: court.codejur, label: courtLabelOf(court) },
      magistratStatuses: APPLICATION_MAGISTRAT_STATUSES.map((id) => ({
        count: counts.magistratStatus.get(id) ?? 0,
        magistratStatus: magistratStatusOf(id),
      })),
    };
  }

  /** the same search as the veille des postes, on the names and the address of the magistrats */
  private async searched<Application extends { magistratId: string }>(
    pool: Application[],
    search: string | undefined,
  ): Promise<Application[]> {
    if (!search?.trim() || pool.length === 0) return pool;

    const found = await this.db.tx.$queryRawTyped(
      findMagistratIdsMatchingSearchRawQuery(toMagistratFullTextQuery(search), [
        ...new Set(pool.map(({ magistratId }) => magistratId)),
      ]),
    );
    const ids = new Set(found.map(({ id }) => id));
    return pool.filter(({ magistratId }) => ids.has(magistratId));
  }
}

export type PoolQuery = {
  magistratStatuses: readonly ApplicationMagistratStatus[];
  search: string | undefined;
  sorting: ApplicationSorting;
};

export class ListPoolApplicationsDto extends createSortableDto(
  z.object({
    magistratStatuses: listOf(z.enum(APPLICATION_MAGISTRAT_STATUSES)),
    search: z.string().optional(),
    sortBy: z.enum(APPLICATION_SORT_FIELDS).optional(),
  }),
) {}

/** one row per application still in the running: a magistrat who applied to the post in two calls has two */
export class ListedPoolApplicationsDto extends createPaginatedZodDto(
  z.object({
    call: applicationCallSchema,
    id: z.uuid(),
    magistrat: applicationMagistratSchema,
    magistratStatus: applicationMagistratStatusSchema,
    /** the day of the last change of the application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    submittedOn: dateOnlyJsonSchema,
  }),
  z.object({
    /** every application of the pool, whatever the filters */
    applicationCount: z.number().int(),
    court: z.object({ id: z.string(), label: z.string() }),
    magistratStatuses: z.array(
      z.object({ count: z.number().int(), magistratStatus: applicationMagistratStatusSchema }),
    ),
  }),
) {}
