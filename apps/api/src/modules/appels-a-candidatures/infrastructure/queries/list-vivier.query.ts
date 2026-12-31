import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { listOf } from '../../../../utils/query-list';
import { Clock } from '../../../framework/clock';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { createSortableDto } from '../../../framework/sorting';
import { CANDIDATURE_MAGISTRAT_STATUSES } from '../../domain/candidature';
import { COUR_DE_CASSATION_CHAMBRES } from '../../domain/cour-de-cassation-chambre';
import {
  CANDIDATURE_SORT_FIELDS,
  candidatureStateOf,
  magistratStatusOf,
} from '../../domain/listed-candidature';
import { courDeCassationChambreSchema } from '../appel-a-candidatures.dto';
import { candidatureAppelOf, candidatureAppelSchema } from '../candidature-appel';
import {
  candidatureMagistratGradeAndPosteSchema,
  candidatureMagistratOf,
  candidatureMagistratSchema,
} from '../candidature-magistrat';
import { candidatureMagistratStatusSchema } from '../candidature-status.dto';
import { MagistratCurrentPosteFinder } from '../finders/magistrat-current-poste.finder';
import { VivierFinder, type VivierPoste, type VivierQuery } from '../finders/vivier.finder';

@Injectable()
export class ListVivierQuery {
  constructor(
    private readonly clock: Clock,
    private readonly magistratCurrentPosteFinder: MagistratCurrentPosteFinder,
    private readonly vivierFinder: VivierFinder,
  ) {}

  @Transactional()
  async handle(
    query: VivierQuery & { pagination: Pagination; poste: VivierPoste; withComments: boolean },
  ): Promise<ListedVivierDto> {
    const now = this.clock.now();
    const { candidatureCount, magistratStatusCounts, matching, poste } = await this.vivierFinder.find({
      ...query,
      now,
    });
    const today = DateOnly.fromInstantInParis(now);

    const page = pageOf(matching, query.pagination);
    const currentPostes = await this.magistratCurrentPosteFinder.among(
      page.map(({ magistrat }) => magistrat.currentPosteId),
    );

    return {
      ...paginate({
        items: page.map((candidature) => ({
          appel: candidatureAppelOf(candidature.appel),
          comment: query.withComments ? candidature.comment : null,
          id: candidature.id,
          magistrat: {
            ...candidatureMagistratOf(candidature.magistrat),
            currentPoste: currentPostes.get(candidature.magistrat.currentPosteId ?? '') ?? null,
            grade: candidature.magistrat.grade,
          },
          magistratStatus: magistratStatusOf(candidature.magistratStatus),
          modifiedOn:
            candidatureStateOf(candidature, candidature.magistratNominatedOn, today).modifiedOn?.toJson() ??
            null,
          sgComment: { comment: query.withComments ? (candidature.sgComment?.comment ?? null) : null },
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
      poste: { id: poste.id, label: poste.label },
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
  chambre: courDeCassationChambreSchema.nullable(),
  /** null for the vivier of the fonction or of a chambre */
  posteProfile: z.object({ id: z.uuid(), precision: z.string() }).nullable(),
});

export class ListVivierOfCourDeCassationDto extends createSortableDto(
  vivierFiltersSchema.extend({
    chambre: z.enum(COUR_DE_CASSATION_CHAMBRES).optional(),
    posteProfileId: z.uuid().optional(),
  }),
) {}

/** one row per candidature still in the running: a magistrat who applied to the poste in two appels has two */
export class ListedVivierDto extends createPaginatedZodDto(
  z.object({
    appel: candidatureAppelSchema,
    /** typed by the magistrat on the website. Null for a membre, like the comment of the secretariat general */
    comment: z.string().nullable(),
    id: z.uuid(),
    magistrat: z.object({
      ...candidatureMagistratSchema.shape,
      ...candidatureMagistratGradeAndPosteSchema.shape,
    }),
    magistratStatus: candidatureMagistratStatusSchema,
    /** null while the candidature is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    sgComment: z.object({ comment: z.string().nullable() }),
    submittedOn: dateOnlyJsonSchema,
  }),
  z.object({
    candidatureCount: z.number().int(),
    magistratStatuses: z.array(
      z.object({ count: z.number().int(), magistratStatus: candidatureMagistratStatusSchema }),
    ),
    poste: z.object({ id: z.string(), label: z.string() }),
  }),
) {}
