import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listPresidentsTribunalJudiciaireRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { AppelsACandidaturesService } from '../../../appels-a-candidatures/appels-a-candidatures.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../../shared/juridiction';
import { civilityOf, presidentTribunalJudiciaireTitle } from '../../domain/magistrat-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PosteAlert } from '../../domain/poste-alert';
import { commentPreviewOf } from '../../domain/poste-comment';
import { type PosteStatus, posteStatusOf } from '../../domain/poste-status';
import { sortedByUrgency } from '../../domain/poste-urgency';
import { PRESIDENT_FONCTION_ID } from '../../domain/president-tribunal-judiciaire';
import { juridictionVacancesOf } from '../../domain/vacance-poste';
import { readsVacanceDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListPresidentsTribunalJudiciaireDto } from '../dtos/veille-des-postes.dto';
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
export class ListPresidentsTribunalJudiciaireQuery {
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
    ressorts: readonly string[];
    search: string | undefined;
    sorting: Sortable<ListPresidentsTribunalJudiciaireDto>;
    statuses: readonly PosteStatus[];
  }): Promise<ListedPresidentsTribunalJudiciaireDto> {
    const withDetails = readsVacanceDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const vacances = juridictionVacancesOf(await this.declaredVacances.all());
    const juridictions = await this.db.tx.$queryRawTyped(
      listPresidentsTribunalJudiciaireRawQuery(
        [...TRIBUNAL_JUDICIAIRE_TYPE_IDS],
        PRESIDENT_FONCTION_ID,
        vacances.map(({ magistratId }) => magistratId),
        vacances.map(({ posteId }) => posteId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const searched = juridictions.filter(({ matchesSearch }) => matchesSearch);
    const propositions = await this.propositions.byMagistrats({
      magistratIds: searched.flatMap(({ id, isHeld }) => (id && isHeld ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = searched.map((juridiction) => {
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
            alertRulesOf('PRESIDENT_TRIBUNAL_JUDICIAIRE'),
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
                title: presidentTribunalJudiciaireTitle({
                  civility: civilityOf(juridiction.civility),
                  juridictionLabel: juridiction.juridictionLabel ?? juridiction.juridictionId,
                }),
              }
            : null,
        ressort: { id: juridiction.ressortId, label: juridiction.ressortLabel ?? juridiction.ressortId },
        status: posteStatusOf({ alertCount: alerts.length, held: !!magistratId, vacance }, today),
        vacanceStartDate,
      };
    });

    const { counts, matching } = facetedRows(
      rows,
      { alert: query.alerts, deadline: query.deadlines, ressort: query.ressorts, status: query.statuses },
      (asked) => ({ ...statusAndAlertValues(asked, today), ressort: (row) => [row.ressort.id] }),
    );
    const sorted =
      query.sorting.sortBy === 'status'
        ? sortedByUrgency(
            matching,
            { alert: query.alerts, deadline: query.deadlines },
            query.sorting.sortDesc,
          )
        : matching;
    // every ressort stays listed, even without a juridiction matching the search, in the order of their cities
    const ressorts = new Map(
      juridictions.map((juridiction) => [
        juridiction.ressortId,
        {
          city: juridiction.ressortCity ?? juridiction.ressortId,
          label: juridiction.ressortLabel ?? juridiction.ressortId,
        },
      ]),
    );

    const page = pageOf(sorted, query.pagination);
    const candidatureCounts = await this.appelsACandidatures.internalCountJuridictionCandidatures({
      juridictionIds: page.map(({ juridiction }) => juridiction.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(
          ({ alerts, commentPreview, installationDate, juridiction, magistrat, ressort, status }) => ({
            alerts: alerts.map(alertJson),
            candidatureCount: candidatureCounts.get(juridiction.id) ?? 0,
            commentPreview,
            installationDate,
            juridiction,
            magistrat,
            ressort,
            status,
          }),
        ),
        pagination: query.pagination,
        totalCount: matching.length,
      }),
      ...countedStatusAndAlertFacets(counts),
      ressorts: [...ressorts]
        .toSorted(([, a], [, b]) => a.city.localeCompare(b.city))
        .map(([id, { label }]) => ({ count: counts.ressort.get(id) ?? 0, id, label })),
    };
  }
}

export class ListedPresidentsTribunalJudiciaireDto extends createPaginatedZodDto(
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
    ressort: z.object({ id: z.string(), label: z.string() }),
    status: posteStatusSchema,
  }),
  statusAndAlertFacetsSchema.extend({
    ressorts: z.array(z.object({ count: z.number(), id: z.string(), label: z.string() })),
  }),
) {}
