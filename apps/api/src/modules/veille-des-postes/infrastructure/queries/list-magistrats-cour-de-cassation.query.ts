import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listMagistratsCourDeCassationRawQuery } from '../../../../generated/prisma/sql';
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
  rankedLolfiPostes,
  SERVICE_TYPES,
  serviceTypeOf,
} from '../../domain/cour-de-cassation-fonction';
import { civilityOf, magistratCourDeCassationTitle } from '../../domain/magistrat-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PosteAlert } from '../../domain/poste-alert';
import { commentPreviewOf } from '../../domain/poste-comment';
import { type PosteStatus, posteStatusOf } from '../../domain/poste-status';
import { sortedByUrgency } from '../../domain/poste-urgency';
import { courDeCassationVacancesOf } from '../../domain/vacance-poste';
import { readsVacanceDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListMagistratsCourDeCassationDto } from '../dtos/veille-des-postes.dto';
import { DeclaredVacanceFinder } from '../finders/declared-vacance.finder';
import { MagistratPropositionsFinder } from '../finders/magistrat-propositions.finder';
import {
  alertJson,
  countedStatusAndAlertFacets,
  magistratAlertSchema,
  posteStatusSchema,
  statusAndAlertFacetsSchema,
  statusAndAlertValues,
} from '../magistrat-alerts';

@Injectable()
export class ListMagistratsCourDeCassationQuery {
  constructor(
    private readonly appelsACandidatures: AppelsACandidaturesService,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly declaredVacances: DeclaredVacanceFinder,
    private readonly propositions: MagistratPropositionsFinder,
  ) {}

  @Transactional()
  async handle(query: {
    alerts: readonly PosteAlert[];
    deadlines: readonly AlertDeadline[];
    fonctions: readonly CourDeCassationFonction[];
    pagination: Pagination;
    reader: VeilleDesPostesReader;
    search: string | undefined;
    sorting: Sortable<ListMagistratsCourDeCassationDto>;
    statuses: readonly PosteStatus[];
  }): Promise<ListedMagistratsCourDeCassationDto> {
    const withDetails = readsVacanceDetails(query.reader);
    const { fonctionIds, gradeIds, ranks } = rankedLolfiPostes();
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const vacances = courDeCassationVacancesOf(await this.declaredVacances.all());
    const magistrats = await this.db.tx.$queryRawTyped(
      listMagistratsCourDeCassationRawQuery(
        COUR_DE_CASSATION_ID,
        fonctionIds,
        // an empty grade stands for any grade: TypedSQL types the list without null
        gradeIds.map((gradeId) => gradeId ?? ''),
        ranks,
        vacances.map(({ magistratId }) => magistratId),
        vacances.map(({ posteId }) => posteId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const propositions = await this.propositions.byMagistrats({
      magistratIds: magistrats.flatMap(({ id, isHeld }) => (isHeld ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = magistrats.map((magistrat) => {
      const fonction = courDeCassationFonctionOfRank(magistrat.rank!);
      const service = serviceTypeOf(magistrat.fonctionId);
      const installationDate = DateOnly.fromOptionalUtcDate(magistrat.installationDate);
      const vacanceStartDate = DateOnly.fromOptionalUtcDate(magistrat.vacanceStartDate);
      const vacance =
        magistrat.vacanceReason && vacanceStartDate
          ? {
              reason: magistrat.vacanceReason,
              reasonDetail: withDetails ? magistrat.vacanceReasonDetail : null,
              startDate: vacanceStartDate,
            }
          : null;
      const held = magistrat.isHeld ?? false;
      const alerts = held
        ? alertsOf(
            {
              birthDate: DateOnly.fromOptionalUtcDate(magistrat.birthDate),
              civility: civilityOf(magistrat.civility),
              installationDate,
              proposition: propositions.get(magistrat.id) ?? null,
            },
            alertRulesOf(fonction),
            today,
          )
        : [];
      return {
        alerts,
        fonction,
        installationDate: installationDate?.toJson() ?? null,
        magistrat: {
          commentPreview: commentPreviewOf(magistrat.comment),
          id: magistrat.id,
          name: magistratFullName(magistrat),
          posteId: magistrat.posteId,
          title: magistratCourDeCassationTitle({
            civility: civilityOf(magistrat.civility),
            fonction,
            service: service.id,
          }),
        },
        service,
        status: posteStatusOf({ alertCount: alerts.length, held, vacance }, today),
        vacanceStartDate,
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

export class ListedMagistratsCourDeCassationDto extends createPaginatedZodDto(
  z.object({
    alerts: z.array(magistratAlertSchema),
    installationDate: dateOnlyJsonSchema.nullable(),
    magistrat: z.object({
      commentPreview: commentPreviewSchema.nullable(),
      id: z.string(),
      name: z.string(),
      posteId: z.number().int(),
      title: z.string(),
    }),
    service: z.object({ id: z.enum(SERVICE_TYPES), label: z.string() }),
    status: posteStatusSchema,
  }),
  statusAndAlertFacetsSchema.extend({
    fonctions: z.array(
      z.object({
        count: z.number(),
        id: z.enum(COUR_DE_CASSATION_FONCTIONS),
        label: z.string(),
        /** one per chambre for the présidents de chambre: their candidatures still in the running whatever the filters */
        viviers: z.array(courDeCassationVivierSchema),
      }),
    ),
  }),
) {}
