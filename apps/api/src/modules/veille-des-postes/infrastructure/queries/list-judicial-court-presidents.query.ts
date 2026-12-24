import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listJudicialCourtPresidentsRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { CallsForApplicationsService } from '../../../calls-for-applications/calls-for-applications.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { JUDICIAL_COURT_TYPE_IDS } from '../../../shared/court';
import { civilityOf, judicialCourtPresidentTitle } from '../../domain/holder-title';
import { PRESIDENT_FUNCTION_ID } from '../../domain/judicial-court-president';
import { type AlertDeadline, alertRulesOf, alertsOf, type PositionAlert } from '../../domain/position-alert';
import { commentPreviewOf } from '../../domain/position-comment';
import { type PositionStatus, positionStatusOf } from '../../domain/position-status';
import { sortedByUrgency } from '../../domain/position-urgency';
import { courtVacanciesOf } from '../../domain/position-vacancy';
import { readsVacancyDetails, type VeilleReader } from '../../domain/veille-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListJudicialCourtPresidentsDto } from '../dtos/veille-des-postes.dto';
import { DeclaredVacancyFinder } from '../finders/declared-vacancy.finder';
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
export class ListJudicialCourtPresidentsQuery {
  constructor(
    private readonly callsForApplications: CallsForApplicationsService,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly declaredVacancies: DeclaredVacancyFinder,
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
    sorting: Sortable<ListJudicialCourtPresidentsDto>;
    statuses: readonly PositionStatus[];
  }): Promise<ListedJudicialCourtPresidentsDto> {
    const withDetails = readsVacancyDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const vacancies = courtVacanciesOf(await this.declaredVacancies.all());
    const courts = await this.db.tx.$queryRawTyped(
      listJudicialCourtPresidentsRawQuery(
        [...JUDICIAL_COURT_TYPE_IDS],
        PRESIDENT_FUNCTION_ID,
        vacancies.map(({ magistratId }) => magistratId),
        vacancies.map(({ positionId }) => positionId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const searched = courts.filter(({ matchesSearch }) => matchesSearch);
    const proposals = await this.proposals.byHolders({
      magistratIds: searched.flatMap(({ id, isHeld }) => (id && isHeld ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = searched.map((court) => {
      const installationDate = DateOnly.fromOptionalUtcDate(court.installationDate);
      const vacancyStartDate = DateOnly.fromOptionalUtcDate(court.vacancyStartDate);
      const vacancy =
        court.vacancyReason && vacancyStartDate
          ? {
              reason: court.vacancyReason,
              reasonDetail: withDetails ? court.vacancyReasonDetail : null,
              startDate: vacancyStartDate,
            }
          : null;
      const holderId = court.isHeld ? court.id : null;
      const alerts = holderId
        ? alertsOf(
            {
              birthDate: DateOnly.fromOptionalUtcDate(court.birthDate),
              civility: civilityOf(court.civility),
              installationDate,
              proposal: proposals.get(holderId) ?? null,
            },
            alertRulesOf('JUDICIAL_COURT_PRESIDENT'),
            today,
          )
        : [];
      return {
        alerts,
        commentPreview: commentPreviewOf(court.comment),
        court: { id: court.courtId, label: court.courtLabel ?? court.courtId },
        installationDate: installationDate?.toJson() ?? null,
        magistrat:
          court.id && court.positionId !== null
            ? {
                id: court.id,
                name: magistratFullName(court),
                positionId: court.positionId,
                title: judicialCourtPresidentTitle({
                  civility: civilityOf(court.civility),
                  courtLabel: court.courtLabel ?? court.courtId,
                }),
              }
            : null,
        ressort: { id: court.ressortId, label: court.ressortLabel ?? court.ressortId },
        status: positionStatusOf({ alertCount: alerts.length, held: !!holderId, vacancy }, today),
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
    // every ressort stays listed, even without a court matching the search, in the order of their cities
    const ressorts = new Map(
      courts.map((court) => [
        court.ressortId,
        { city: court.ressortCity ?? court.ressortId, label: court.ressortLabel ?? court.ressortId },
      ]),
    );

    const page = pageOf(sorted, query.pagination);
    const applicationCounts = await this.callsForApplications.internalCountCourtApplications({
      courtIds: page.map(({ court }) => court.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(
          ({ alerts, commentPreview, court, installationDate, magistrat, ressort, status }) => ({
            alerts: alerts.map(alertJson),
            applicationCount: applicationCounts.get(court.id) ?? 0,
            commentPreview,
            court,
            installationDate,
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

export class ListedJudicialCourtPresidentsDto extends createPaginatedZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    /** the applications still in the running for the post, whatever their call */
    applicationCount: z.number().int(),
    commentPreview: commentPreviewSchema.nullable(),
    court: z.object({ id: z.string(), label: z.string() }),
    installationDate: dateOnlyJsonSchema.nullable(),
    magistrat: z
      .object({
        id: z.string(),
        name: z.string(),
        positionId: z.number().int(),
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
