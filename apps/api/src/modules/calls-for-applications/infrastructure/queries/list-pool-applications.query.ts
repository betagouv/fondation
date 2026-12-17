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
import { COURT_OF_CASSATION_CHAMBERS } from '../../domain/court-of-cassation-chamber';
import {
  APPLICATION_SORT_FIELDS,
  type ApplicationSorting,
  applicationStateOf,
  magistratStatusOf,
  sortedApplications,
} from '../../domain/listed-application';
import {
  type CourtOfCassationPoolPost,
  coversSeveralPosts,
  hasPool,
  pooled,
  positionPoolLabelOf,
} from '../../domain/pool';
import { APPLICATION_CALL_SELECT, applicationCallOf, applicationCallSchema } from '../application-call';
import {
  APPLICATION_MAGISTRAT_SELECT,
  applicationMagistratOf,
  applicationMagistratSchema,
} from '../application-magistrat';
import { applicationMagistratStatusSchema } from '../application-status.dto';
import {
  APPLICATION_TARGET_POSITION_SELECT,
  applicationTargetPositionOf,
  applicationTargetPositionSchema,
} from '../application-target-position';
import { courtOfCassationChamberSchema } from '../call-for-applications.dto';

@Injectable()
export class ListPoolApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole like the applications of a post of a call: a few dozen applications for a post */
  @Transactional()
  async handle(
    query: PoolQuery & { pagination: Pagination; post: PoolPost },
  ): Promise<ListedPoolApplicationsDto> {
    const now = this.clock.now();
    const post =
      'courtId' in query.post ? await this.court(query.post.courtId, now) : courtOfCassationPost(query.post);

    const applications = await this.db.tx.application.findMany({
      select: {
        call: { select: APPLICATION_CALL_SELECT },
        changedAt: true,
        id: true,
        magistrat: { select: APPLICATION_MAGISTRAT_SELECT },
        magistratId: true,
        magistratStatus: true,
        ...APPLICATION_TARGET_POSITION_SELECT,
        replacedAt: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.ApplicationSelect,
      where:
        'courtId' in query.post
          ? { courtId: query.post.courtId }
          : { position: query.post.position, positionChamber: query.post.chamber },
    });
    const namesTargetPosition = !('courtId' in query.post) && coversSeveralPosts(query.post);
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
          targetPosition: namesTargetPosition ? applicationTargetPositionOf(application) : null,
        })),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      applicationCount: pool.length,
      magistratStatuses: APPLICATION_MAGISTRAT_STATUSES.map((id) => ({
        count: counts.magistratStatus.get(id) ?? 0,
        magistratStatus: magistratStatusOf(id),
      })),
      post,
    };
  }

  private async court(courtId: string, now: Date): Promise<{ id: string; label: string }> {
    const court = await this.db.tx.jurisdiction.findUnique({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
      } satisfies Prisma.JurisdictionSelect,
      where: { codejur: courtId },
    });
    // the veille lists no other court: a link kept from a court since removed finds nothing
    if (!court || !isOpenCourtHeadedByCsm(court, now)) throw new NotFoundException();

    return { id: court.codejur, label: courtLabelOf(court) };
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

/** the head of a court by its code or a post of the Cour de cassation */
export type PoolPost = { courtId: string } | CourtOfCassationPoolPost;

/** a chamber is told apart by its id: the ids of the chambers and of the positions differ */
function courtOfCassationPost(post: CourtOfCassationPoolPost): { id: string; label: string } {
  if (!hasPool(post)) throw new NotFoundException();
  return { id: post.chamber ?? post.position, label: positionPoolLabelOf(post) };
}

export type PoolQuery = {
  magistratStatuses: readonly ApplicationMagistratStatus[];
  search: string | undefined;
  sorting: ApplicationSorting;
};

const poolFiltersSchema = z.object({
  magistratStatuses: listOf(z.enum(APPLICATION_MAGISTRAT_STATUSES)),
  search: z.string().optional(),
  sortBy: z.enum(APPLICATION_SORT_FIELDS).optional(),
});

export class ListPoolApplicationsDto extends createSortableDto(poolFiltersSchema) {}

export const courtOfCassationPoolSchema = z.object({
  applicationCount: z.number().int(),
  chamber: courtOfCassationChamberSchema.nullable(),
});

export class ListCourtOfCassationPoolApplicationsDto extends createSortableDto(
  poolFiltersSchema.extend({ chamber: z.enum(COURT_OF_CASSATION_CHAMBERS).optional() }),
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
    /** the post the application targets when its pool gathers several: null for a court or a pool of one post */
    targetPosition: applicationTargetPositionSchema,
  }),
  z.object({
    /** every application of the pool, whatever the filters */
    applicationCount: z.number().int(),
    magistratStatuses: z.array(
      z.object({ count: z.number().int(), magistratStatus: applicationMagistratStatusSchema }),
    ),
    /** the head of a court by its code or a post of the Cour de cassation */
    post: z.object({ id: z.string(), label: z.string() }),
  }),
) {}
