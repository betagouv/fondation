import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listCourDeCassationHoldersRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { AppelsACandidaturesService } from '../../../appels-a-candidatures/appels-a-candidatures.service';
import { courDeCassationVivierSchema } from '../../../appels-a-candidatures/infrastructure/queries/list-vivier.query';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import {
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../../shared/cour-de-cassation-fonction.enum';
import {
  COUR_DE_CASSATION_ID,
  courDeCassationFonctionOfRank,
  courDeCassationFonctions,
  HOLDER_SERVICES,
  holderServiceOf,
  rankedLolfiPostes,
} from '../../domain/cour-de-cassation-fonction';
import { civilityOf, courDeCassationHolderTitle } from '../../domain/holder-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PosteAlert } from '../../domain/poste-alert';
import { commentPreviewOf } from '../../domain/poste-comment';
import { type PosteStatus, posteStatusOf } from '../../domain/poste-status';
import { sortedByUrgency } from '../../domain/poste-urgency';
import { readsVacancyDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListCourDeCassationHoldersDto } from '../dtos/veille-des-postes.dto';
import { HolderPropositionsFinder } from '../finders/holder-propositions.finder';
import {
  alertJson,
  countedStatusAndAlertFacets,
  holderAlertSchema,
  posteStatusSchema,
  statusAndAlertFacetsSchema,
  statusAndAlertValues,
} from '../holder-alerts';

@Injectable()
export class ListCourDeCassationHoldersQuery {
  constructor(
    private readonly appelsACandidatures: AppelsACandidaturesService,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly propositions: HolderPropositionsFinder,
  ) {}

  @Transactional()
  async handle(query: {
    alerts: readonly PosteAlert[];
    deadlines: readonly AlertDeadline[];
    fonctions: readonly CourDeCassationFonction[];
    pagination: Pagination;
    reader: VeilleDesPostesReader;
    search: string | undefined;
    sorting: Sortable<ListCourDeCassationHoldersDto>;
    statuses: readonly PosteStatus[];
  }): Promise<ListedCourDeCassationHoldersDto> {
    const withDetails = readsVacancyDetails(query.reader);
    const { fonctionIds, gradeIds, ranks } = rankedLolfiPostes();
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const holders = await this.db.tx.$queryRawTyped(
      listCourDeCassationHoldersRawQuery(
        COUR_DE_CASSATION_ID,
        fonctionIds,
        // an empty grade stands for any grade: TypedSQL types the list without null
        gradeIds.map((gradeId) => gradeId ?? ''),
        ranks,
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const propositions = await this.propositions.byHolders({ magistratIds: holders.map(({ id }) => id) });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = holders.map((holder) => {
      const fonction = courDeCassationFonctionOfRank(holder.rank!);
      const service = holderServiceOf(holder.fonctionId);
      const installationDate = DateOnly.fromOptionalUtcDate(holder.installationDate);
      const vacancyStartDate = DateOnly.fromOptionalUtcDate(holder.vacancyStartDate);
      const vacancy =
        holder.vacancyReason && vacancyStartDate
          ? {
              reason: holder.vacancyReason,
              reasonDetail: withDetails ? holder.vacancyReasonDetail : null,
              startDate: vacancyStartDate,
            }
          : null;
      const alerts = alertsOf(
        {
          birthDate: DateOnly.fromOptionalUtcDate(holder.birthDate),
          civility: civilityOf(holder.civility),
          installationDate,
          proposition: propositions.get(holder.id) ?? null,
        },
        alertRulesOf(fonction),
        today,
      );
      return {
        alerts,
        fonction,
        installationDate: installationDate?.toJson() ?? null,
        magistrat: {
          commentPreview: commentPreviewOf(holder.comment),
          id: holder.id,
          name: magistratFullName(holder),
          title: courDeCassationHolderTitle({
            civility: civilityOf(holder.civility),
            fonction,
            service: service.id,
          }),
        },
        service,
        status: posteStatusOf({ alertCount: alerts.length, held: true, vacancy }, today),
        vacancyStartDate,
      };
    });

    const { counts, matching } = facetedRows(
      rows,
      { alert: query.alerts, deadline: query.deadlines, fonction: query.fonctions, status: query.statuses },
      (asked) => ({ ...statusAndAlertValues(asked, today), fonction: (row) => [row.fonction] }),
    );
    const sorted =
      query.sorting.sortBy === 'status'
        ? sortedByUrgency(
            matching,
            { alert: query.alerts, deadline: query.deadlines },
            query.sorting.sortDesc,
          )
        : matching;

    const viviers = await this.appelsACandidatures.internalCourDeCassationViviers({ on: today });

    return {
      ...paginate({
        items: pageOf(sorted, query.pagination).map(
          ({ alerts, installationDate, magistrat, service, status }) => ({
            alerts: alerts.map(alertJson),
            installationDate,
            magistrat,
            service,
            status,
          }),
        ),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      ...countedStatusAndAlertFacets(counts),
      fonctions: courDeCassationFonctions().map((fonction) => ({
        ...fonction,
        count: counts.fonction.get(fonction.id) ?? 0,
        viviers: viviers.get(fonction.id) ?? [],
      })),
    };
  }
}

export class ListedCourDeCassationHoldersDto extends createPaginatedZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    installationDate: dateOnlyJsonSchema.nullable(),
    magistrat: z.object({
      commentPreview: commentPreviewSchema.nullable(),
      id: z.string(),
      name: z.string(),
      title: z.string(),
    }),
    service: z.object({ id: z.enum(HOLDER_SERVICES), label: z.string() }),
    status: posteStatusSchema,
  }),
  statusAndAlertFacetsSchema.extend({
    fonctions: z.array(
      z.object({
        count: z.number(),
        id: z.enum(COUR_DE_CASSATION_FONCTIONS),
        label: z.string(),
        /** one per chamber for the chamber presidents: their candidatures still in the running whatever the filters */
        viviers: z.array(courDeCassationVivierSchema),
      }),
    ),
  }),
) {}
