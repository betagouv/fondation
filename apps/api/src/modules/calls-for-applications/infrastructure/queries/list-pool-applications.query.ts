import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { listOf } from '../../../../utils/query-list';
import { Clock } from '../../../framework/clock';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { createSortableDto } from '../../../framework/sorting';
import { APPLICATION_MAGISTRAT_STATUSES } from '../../domain/application';
import { COURT_OF_CASSATION_CHAMBERS } from '../../domain/court-of-cassation-chamber';
import {
  APPLICATION_SORT_FIELDS,
  applicationStateOf,
  magistratStatusOf,
} from '../../domain/listed-application';
import { applicationCallOf, applicationCallSchema } from '../application-call';
import {
  applicationMagistratGradeAndPositionSchema,
  applicationMagistratOf,
  applicationMagistratSchema,
} from '../application-magistrat';
import { applicationMagistratStatusSchema } from '../application-status.dto';
import { courtOfCassationChamberSchema } from '../call-for-applications.dto';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';
import { PoolApplicationsFinder, type PoolPost, type PoolQuery } from '../finders/pool-applications.finder';

@Injectable()
export class ListPoolApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
    private readonly poolApplications: PoolApplicationsFinder,
  ) {}

  @Transactional()
  async handle(
    query: PoolQuery & { pagination: Pagination; post: PoolPost },
  ): Promise<ListedPoolApplicationsDto> {
    const now = this.clock.now();
    const { applicationCount, magistratStatusCounts, matching, post } = await this.poolApplications.find({
      ...query,
      now,
    });
    const today = DateOnly.fromInstantInParis(now);

    const page = pageOf(matching, query.pagination);
    const currentPositions = await this.magistratCurrentPositionFinder.among(
      page.map(({ magistrat }) => magistrat.currentPositionId),
    );

    return {
      ...paginate({
        items: page.map((application) => ({
          call: applicationCallOf(application.call),
          id: application.id,
          magistrat: {
            ...applicationMagistratOf(application.magistrat),
            currentPosition: currentPositions.get(application.magistrat.currentPositionId ?? '') ?? null,
            grade: application.magistrat.grade,
          },
          magistratStatus: magistratStatusOf(application.magistratStatus),
          modifiedOn:
            applicationStateOf(application, application.magistratNominatedOn, today).modifiedOn?.toJson() ??
            null,
          submittedOn: DateOnly.fromInstantInParis(application.submittedAt).toJson(),
        })),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      applicationCount,
      magistratStatuses: APPLICATION_MAGISTRAT_STATUSES.map((id) => ({
        count: magistratStatusCounts.get(id) ?? 0,
        magistratStatus: magistratStatusOf(id),
      })),
      post: { id: post.id, label: post.label },
    };
  }
}

const poolFiltersSchema = z.object({
  magistratStatuses: listOf(z.enum(APPLICATION_MAGISTRAT_STATUSES)),
  search: z.string().optional(),
  sortBy: z.enum(APPLICATION_SORT_FIELDS).optional(),
});

export class ListPoolApplicationsDto extends createSortableDto(poolFiltersSchema) {}

export const courtOfCassationPoolSchema = z.object({
  applicationCount: z.number().int(),
  chamber: courtOfCassationChamberSchema.nullable(),
  /** a profiled post of the position with applications in the running (null for the pool of the position or a chamber) */
  profiledPost: z.object({ id: z.uuid(), precision: z.string() }).nullable(),
});

export class ListCourtOfCassationPoolApplicationsDto extends createSortableDto(
  poolFiltersSchema.extend({
    chamber: z.enum(COURT_OF_CASSATION_CHAMBERS).optional(),
    /** one of the profiled posts of the position: its pool stays apart from the pool of the position */
    profiledPostId: z.uuid().optional(),
  }),
) {}

/** one row per application still in the running: a magistrat who applied to the post in two calls has two */
export class ListedPoolApplicationsDto extends createPaginatedZodDto(
  z.object({
    call: applicationCallSchema,
    id: z.uuid(),
    magistrat: z.object({
      ...applicationMagistratSchema.shape,
      ...applicationMagistratGradeAndPositionSchema.shape,
    }),
    magistratStatus: applicationMagistratStatusSchema,
    /** the day of the last change of the application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    submittedOn: dateOnlyJsonSchema,
  }),
  z.object({
    /** every application of the pool, whatever the filters */
    applicationCount: z.number().int(),
    magistratStatuses: z.array(
      z.object({ count: z.number().int(), magistratStatus: applicationMagistratStatusSchema }),
    ),
    /** the head of a court by its code or a post of the Cour de cassation or one of its profiled posts */
    post: z.object({ id: z.string(), label: z.string() }),
  }),
) {}
