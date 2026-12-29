import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { listOf } from '../../../../utils/query-list';
import { Clock } from '../../../framework/clock';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { createSortableDto } from '../../../framework/sorting';
import { CANDIDATURE_MAGISTRAT_STATUSES } from '../../domain/candidature';
import { COUR_DE_CASSATION_CHAMBERS } from '../../domain/cour-de-cassation-chamber';
import {
  CANDIDATURE_SORT_FIELDS,
  candidatureStateOf,
  magistratStatusOf,
} from '../../domain/listed-candidature';
import { courDeCassationChamberSchema } from '../appel-a-candidatures.dto';
import { candidatureAppelOf, candidatureAppelSchema } from '../candidature-appel';
import {
  candidatureMagistratGradeAndPositionSchema,
  candidatureMagistratOf,
  candidatureMagistratSchema,
} from '../candidature-magistrat';
import { candidatureMagistratStatusSchema } from '../candidature-status.dto';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';
import { VivierFinder, type VivierPost, type VivierQuery } from '../finders/vivier.finder';

@Injectable()
export class ListVivierQuery {
  constructor(
    private readonly clock: Clock,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
    private readonly vivierFinder: VivierFinder,
  ) {}

  @Transactional()
  async handle(query: VivierQuery & { pagination: Pagination; post: VivierPost }): Promise<ListedVivierDto> {
    const now = this.clock.now();
    const { candidatureCount, magistratStatusCounts, matching, post } = await this.vivierFinder.find({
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
        items: page.map((candidature) => ({
          appel: candidatureAppelOf(candidature.appel),
          id: candidature.id,
          magistrat: {
            ...candidatureMagistratOf(candidature.magistrat),
            currentPosition: currentPositions.get(candidature.magistrat.currentPositionId ?? '') ?? null,
            grade: candidature.magistrat.grade,
          },
          magistratStatus: magistratStatusOf(candidature.magistratStatus),
          modifiedOn:
            candidatureStateOf(candidature, candidature.magistratNominatedOn, today).modifiedOn?.toJson() ??
            null,
          submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt).toJson(),
        })),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      candidatureCount,
      magistratStatuses: CANDIDATURE_MAGISTRAT_STATUSES.map((id) => ({
        count: magistratStatusCounts.get(id) ?? 0,
        magistratStatus: magistratStatusOf(id),
      })),
      post: { id: post.id, label: post.label },
    };
  }
}

const vivierFiltersSchema = z.object({
  magistratStatuses: listOf(z.enum(CANDIDATURE_MAGISTRAT_STATUSES)),
  search: z.string().optional(),
  sortBy: z.enum(CANDIDATURE_SORT_FIELDS).optional(),
});

export class ListVivierDto extends createSortableDto(vivierFiltersSchema) {}

export const courDeCassationVivierSchema = z.object({
  candidatureCount: z.number().int(),
  chamber: courDeCassationChamberSchema.nullable(),
  /** a profiled post of the position with candidatures in the running (null for the vivier of the position or a chamber) */
  profiledPost: z.object({ id: z.uuid(), precision: z.string() }).nullable(),
});

export class ListVivierOfCourDeCassationDto extends createSortableDto(
  vivierFiltersSchema.extend({
    chamber: z.enum(COUR_DE_CASSATION_CHAMBERS).optional(),
    /** one of the profiled posts of the position: its vivier stays apart from the vivier of the position */
    profiledPostId: z.uuid().optional(),
  }),
) {}

/** one row per candidature still in the running: a magistrat who applied to the post in two appels has two */
export class ListedVivierDto extends createPaginatedZodDto(
  z.object({
    appel: candidatureAppelSchema,
    id: z.uuid(),
    magistrat: z.object({
      ...candidatureMagistratSchema.shape,
      ...candidatureMagistratGradeAndPositionSchema.shape,
    }),
    magistratStatus: candidatureMagistratStatusSchema,
    /** the day of the last change of the candidature, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    submittedOn: dateOnlyJsonSchema,
  }),
  z.object({
    /** every candidature of the vivier, whatever the filters */
    candidatureCount: z.number().int(),
    magistratStatuses: z.array(
      z.object({ count: z.number().int(), magistratStatus: candidatureMagistratStatusSchema }),
    ),
    /** the head of a juridiction by its code or a post of the Cour de cassation or one of its profiled posts */
    post: z.object({ id: z.string(), label: z.string() }),
  }),
) {}
