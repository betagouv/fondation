import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listTribunalJudiciairePresidentsRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { CallsForApplicationsService } from '../../../calls-for-applications/calls-for-applications.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../../shared/juridiction';
import { civilityOf, tribunalJudiciairePresidentTitle } from '../../domain/holder-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PositionAlert } from '../../domain/position-alert';
import { commentPreviewOf } from '../../domain/position-comment';
import { type PositionStatus, positionStatusOf } from '../../domain/position-status';
import { sortedByUrgency } from '../../domain/position-urgency';
import { PRESIDENT_FUNCTION_ID } from '../../domain/tribunal-judiciaire-president';
import { readsVacancyDetails, type VeilleReader } from '../../domain/veille-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListTribunalJudiciairePresidentsDto } from '../dtos/veille-des-postes.dto';
import { HolderProposalsFinder } from '../finders/holder-proposals.finder';
import {
  alertJson,
  countedStatusAndAlertFacets,
  holderAlertSchema,
  positionStatusSchema,
  statusAndAlertFacetsSchema,
  statusAndAlertValues,
} from '../holder-alerts';

@Injectable()
export class ListTribunalJudiciairePresidentsQuery {
  constructor(
    private readonly callsForApplications: CallsForApplicationsService,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly proposals: HolderProposalsFinder,
  ) {}

  @Transactional()
  async handle(query: {
    alerts: readonly PositionAlert[];
    deadlines: readonly AlertDeadline[];
    pagination: Pagination;
    reader: VeilleReader;
    ressorts: readonly string[];
    search: string | undefined;
    sorting: Sortable<ListTribunalJudiciairePresidentsDto>;
    statuses: readonly PositionStatus[];
  }): Promise<ListedTribunalJudiciairePresidentsDto> {
    const withDetails = readsVacancyDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const juridictions = await this.db.tx.$queryRawTyped(
      listTribunalJudiciairePresidentsRawQuery(
        [...TRIBUNAL_JUDICIAIRE_TYPE_IDS],
        PRESIDENT_FUNCTION_ID,
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const searched = juridictions.filter(({ matchesSearch }) => matchesSearch);
    const proposals = await this.proposals.byHolders({
      magistratIds: searched.flatMap(({ id }) => (id ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = searched.map((juridiction) => {
      const installationDate = DateOnly.fromOptionalUtcDate(juridiction.installationDate);
      const vacancyStartDate = DateOnly.fromOptionalUtcDate(juridiction.vacancyStartDate);
      const vacancy =
        juridiction.vacancyReason && vacancyStartDate
          ? {
              reason: juridiction.vacancyReason,
              reasonDetail: withDetails ? juridiction.vacancyReasonDetail : null,
              startDate: vacancyStartDate,
            }
          : null;
      const alerts = juridiction.id
        ? alertsOf(
            {
              birthDate: DateOnly.fromOptionalUtcDate(juridiction.birthDate),
              civility: civilityOf(juridiction.civility),
              installationDate,
              proposal: proposals.get(juridiction.id) ?? null,
            },
            alertRulesOf('TRIBUNAL_JUDICIAIRE_PRESIDENT'),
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
        magistrat: juridiction.id
          ? {
              id: juridiction.id,
              name: magistratFullName(juridiction),
              title: tribunalJudiciairePresidentTitle({
                civility: civilityOf(juridiction.civility),
                juridictionLabel: juridiction.juridictionLabel ?? juridiction.juridictionId,
              }),
            }
          : null,
        ressort: { id: juridiction.ressortId, label: juridiction.ressortLabel ?? juridiction.ressortId },
        status: positionStatusOf({ alertCount: alerts.length, held: !!juridiction.id, vacancy }, today),
        vacancyStartDate,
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
    const applicationCounts = await this.callsForApplications.internalCountJuridictionApplications({
      juridictionIds: page.map(({ juridiction }) => juridiction.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(
          ({ alerts, commentPreview, installationDate, juridiction, magistrat, ressort, status }) => ({
            alerts: alerts.map(alertJson),
            applicationCount: applicationCounts.get(juridiction.id) ?? 0,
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

export class ListedTribunalJudiciairePresidentsDto extends createPaginatedZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    /** the applications still in the running for the post, whatever their call */
    applicationCount: z.number().int(),
    commentPreview: commentPreviewSchema.nullable(),
    installationDate: dateOnlyJsonSchema.nullable(),
    juridiction: z.object({ id: z.string(), label: z.string() }),
    magistrat: z
      .object({
        id: z.string(),
        name: z.string(),
        title: z.string(),
      })
      .nullable(),
    ressort: z.object({ id: z.string(), label: z.string() }),
    status: positionStatusSchema,
  }),
  statusAndAlertFacetsSchema.extend({
    ressorts: z.array(z.object({ count: z.number(), id: z.string(), label: z.string() })),
  }),
) {}
