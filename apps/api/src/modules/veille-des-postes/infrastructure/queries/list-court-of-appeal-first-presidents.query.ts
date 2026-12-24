import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listCourtOfAppealFirstPresidentsRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { CallsForApplicationsService } from '../../../calls-for-applications/calls-for-applications.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { COURT_OF_APPEAL_HEADS } from '../../domain/court-of-appeal-first-president';
import { civilityOf, courtOfAppealHeadTitle } from '../../domain/holder-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PositionAlert } from '../../domain/position-alert';
import { commentPreviewOf } from '../../domain/position-comment';
import { type PositionStatus, positionStatusOf } from '../../domain/position-status';
import { sortedByUrgency } from '../../domain/position-urgency';
import { courtVacanciesOf } from '../../domain/position-vacancy';
import { readsVacancyDetails, type VeilleReader } from '../../domain/veille-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListCourtOfAppealFirstPresidentsDto } from '../dtos/veille-des-postes.dto';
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
export class ListCourtOfAppealFirstPresidentsQuery {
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
    search: string | undefined;
    sorting: Sortable<ListCourtOfAppealFirstPresidentsDto>;
    statuses: readonly PositionStatus[];
  }): Promise<ListedCourtOfAppealFirstPresidentsDto> {
    const withDetails = readsVacancyDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const vacancies = courtVacanciesOf(await this.declaredVacancies.all());
    const courts = await this.db.tx.$queryRawTyped(
      listCourtOfAppealFirstPresidentsRawQuery(
        COURT_OF_APPEAL_HEADS.map(({ jurisdictionTypeId }) => jurisdictionTypeId),
        COURT_OF_APPEAL_HEADS.map(({ functionId }) => functionId),
        vacancies.map(({ magistratId }) => magistratId),
        vacancies.map(({ positionId }) => positionId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const proposals = await this.proposals.byHolders({
      magistratIds: courts.flatMap(({ id, isHeld }) => (id && isHeld ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = courts.map((court) => {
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
            alertRulesOf('COURT_OF_APPEAL_FIRST_PRESIDENT'),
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
                title: courtOfAppealHeadTitle({
                  civility: civilityOf(court.civility),
                  courtLabel: court.courtLabel ?? court.courtId,
                  courtTypeId: court.courtTypeId,
                }),
              }
            : null,
        status: positionStatusOf({ alertCount: alerts.length, held: !!holderId, vacancy }, today),
        vacancyStartDate,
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
    const applicationCounts = await this.callsForApplications.internalCountCourtApplications({
      courtIds: page.map(({ court }) => court.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(({ alerts, commentPreview, court, installationDate, magistrat, status }) => ({
          alerts: alerts.map(alertJson),
          applicationCount: applicationCounts.get(court.id) ?? 0,
          commentPreview,
          court,
          installationDate,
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

export class ListedCourtOfAppealFirstPresidentsDto extends createPaginatedZodDto(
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
    status: positionStatusSchema,
  }),
  statusAndAlertFacetsSchema,
) {}
