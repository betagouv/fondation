import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { listCourDAppelFirstPresidentsRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { CallsForApplicationsService } from '../../../calls-for-applications/calls-for-applications.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { COUR_D_APPEL_HEADS } from '../../domain/cour-d-appel-first-president';
import { civilityOf, courDAppelHeadTitle } from '../../domain/holder-title';
import { type AlertDeadline, alertRulesOf, alertsOf, type PositionAlert } from '../../domain/position-alert';
import { commentPreviewOf } from '../../domain/position-comment';
import { type PositionStatus, positionStatusOf } from '../../domain/position-status';
import { sortedByUrgency } from '../../domain/position-urgency';
import { readsVacancyDetails, type VeilleReader } from '../../domain/veille-reader';
import { commentPreviewSchema } from '../comment-preview';
import type { ListCourDAppelFirstPresidentsDto } from '../dtos/veille-des-postes.dto';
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
export class ListCourDAppelFirstPresidentsQuery {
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
    search: string | undefined;
    sorting: Sortable<ListCourDAppelFirstPresidentsDto>;
    statuses: readonly PositionStatus[];
  }): Promise<ListedCourDAppelFirstPresidentsDto> {
    const withDetails = readsVacancyDetails(query.reader);
    const search = query.search?.trim() ? toMagistratFullTextQuery(query.search) : null;
    const courts = await this.db.tx.$queryRawTyped(
      listCourDAppelFirstPresidentsRawQuery(
        COUR_D_APPEL_HEADS.map(({ jurisdictionTypeId }) => jurisdictionTypeId),
        COUR_D_APPEL_HEADS.map(({ functionId }) => functionId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const proposals = await this.proposals.byHolders({
      magistratIds: courts.flatMap(({ id }) => (id ? [id] : [])),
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
      const alerts = court.id
        ? alertsOf(
            {
              birthDate: DateOnly.fromOptionalUtcDate(court.birthDate),
              civility: civilityOf(court.civility),
              installationDate,
              proposal: proposals.get(court.id) ?? null,
            },
            alertRulesOf('COUR_D_APPEL_FIRST_PRESIDENT'),
            today,
          )
        : [];
      return {
        alerts,
        commentPreview: commentPreviewOf(court.comment),
        court: { id: court.courtId, label: court.courtLabel ?? court.courtId },
        installationDate: installationDate?.toJson() ?? null,
        magistrat: court.id
          ? {
              id: court.id,
              name: magistratFullName(court),
              title: courDAppelHeadTitle({
                civility: civilityOf(court.civility),
                courtLabel: court.courtLabel ?? court.courtId,
                courtTypeId: court.courtTypeId,
              }),
            }
          : null,
        status: positionStatusOf({ alertCount: alerts.length, held: !!court.id, vacancy }, today),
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

export class ListedCourDAppelFirstPresidentsDto extends createPaginatedZodDto(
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
        title: z.string(),
      })
      .nullable(),
    status: positionStatusSchema,
  }),
  statusAndAlertFacetsSchema,
) {}
