import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listPremiersPresidentsCourDAppelRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { AppelsACandidaturesService } from '../../../appels-a-candidatures/appels-a-candidatures.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { civilityOf, courDAppelHeadTitle } from '../../domain/magistrat-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PosteAlert } from '../../domain/poste-alert';
import { commentPreviewOf } from '../../domain/poste-comment';
import { type PosteStatus, posteStatusOf } from '../../domain/poste-status';
import { sortedByUrgency } from '../../domain/poste-urgency';
import { COUR_D_APPEL_HEADS } from '../../domain/premier-president-cour-d-appel';
import { juridictionVacancesOf } from '../../domain/vacance-poste';
import { readsVacanceDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListPremiersPresidentsCourDAppelDto } from '../dtos/veille-des-postes.dto';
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
export class ListPremiersPresidentsCourDAppelQuery {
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
    pagination: Pagination;
    reader: VeilleDesPostesReader;
    search: string | undefined;
    sorting: Sortable<ListPremiersPresidentsCourDAppelDto>;
    statuses: readonly PosteStatus[];
  }): Promise<ListedPremiersPresidentsCourDAppelDto> {
    const withDetails = readsVacanceDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const vacances = juridictionVacancesOf(await this.declaredVacances.all());
    const juridictions = await this.db.tx.$queryRawTyped(
      listPremiersPresidentsCourDAppelRawQuery(
        COUR_D_APPEL_HEADS.map(({ juridictionTypeId }) => juridictionTypeId),
        COUR_D_APPEL_HEADS.map(({ fonctionId }) => fonctionId),
        vacances.map(({ magistratId }) => magistratId),
        vacances.map(({ posteId }) => posteId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const propositions = await this.propositions.byMagistrats({
      magistratIds: juridictions.flatMap(({ id, isHeld }) => (id && isHeld ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = juridictions.map((juridiction) => {
      const installationDate = DateOnly.fromOptionalUtcDate(juridiction.installationDate);
      const vacanceStartDate = DateOnly.fromOptionalUtcDate(juridiction.vacanceStartDate);
      const vacance =
        juridiction.vacanceReason && vacanceStartDate
          ? {
              reason: juridiction.vacanceReason,
              reasonDetail: withDetails ? juridiction.vacanceReasonDetail : null,
              startDate: vacanceStartDate,
            }
          : null;
      const magistratId = juridiction.isHeld ? juridiction.id : null;
      const alerts = magistratId
        ? alertsOf(
            {
              birthDate: DateOnly.fromOptionalUtcDate(juridiction.birthDate),
              civility: civilityOf(juridiction.civility),
              installationDate,
              proposition: propositions.get(magistratId) ?? null,
            },
            alertRulesOf('PREMIER_PRESIDENT_COUR_D_APPEL'),
            today,
          )
        : [];
      return {
        alerts,
        commentPreview: commentPreviewOf(juridiction.comment),
        installationDate: installationDate?.toJson() ?? null,
        juridiction: {
          id: juridiction.juridictionId,
          label: juridiction.juridictionLabel ?? juridiction.juridictionId,
        },
        magistrat:
          juridiction.id && juridiction.posteId !== null
            ? {
                id: juridiction.id,
                name: magistratFullName(juridiction),
                posteId: juridiction.posteId,
                title: courDAppelHeadTitle({
                  civility: civilityOf(juridiction.civility),
                  juridictionLabel: juridiction.juridictionLabel ?? juridiction.juridictionId,
                  juridictionTypeId: juridiction.juridictionTypeId,
                }),
              }
            : null,
        status: posteStatusOf({ alertCount: alerts.length, held: !!magistratId, vacance }, today),
        vacanceStartDate,
      };
    });

    const { counts, matching } = facetedRows(
      rows,
      { alert: query.alerts, deadline: query.deadlines, status: query.statuses },
      (asked) => statusAndAlertValues(asked, today),
    );
    const sorted =
      query.sorting.sortBy === 'status'
        ? sortedByUrgency(
            matching,
            { alert: query.alerts, deadline: query.deadlines },
            query.sorting.sortDesc,
          )
        : matching;
    const page = pageOf(sorted, query.pagination);
    const candidatureCounts = await this.appelsACandidatures.internalCountJuridictionCandidatures({
      juridictionIds: page.map(({ juridiction }) => juridiction.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(({ alerts, commentPreview, installationDate, juridiction, magistrat, status }) => ({
          alerts: alerts.map(alertJson),
          candidatureCount: candidatureCounts.get(juridiction.id) ?? 0,
          commentPreview,
          installationDate,
          juridiction,
          magistrat,
          status,
        })),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      ...countedStatusAndAlertFacets(counts),
    };
  }
}

export class ListedPremiersPresidentsCourDAppelDto extends createPaginatedZodDto(
  z.object({
    alerts: z.array(magistratAlertSchema),
    /** the candidatures still in the running for the poste, whatever their appel */
    candidatureCount: z.number().int(),
    commentPreview: commentPreviewSchema.nullable(),
    installationDate: dateOnlyJsonSchema.nullable(),
    juridiction: z.object({ id: z.string(), label: z.string() }),
    magistrat: z
      .object({
        id: z.string(),
        name: z.string(),
        posteId: z.number().int(),
        title: z.string(),
      })
      .nullable(),
    status: posteStatusSchema,
  }),
  statusAndAlertFacetsSchema,
) {}
