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
    const juridictions = await this.db.tx.$queryRawTyped(
      listCourDAppelFirstPresidentsRawQuery(
        COUR_D_APPEL_HEADS.map(({ juridictionTypeId }) => juridictionTypeId),
        COUR_D_APPEL_HEADS.map(({ functionId }) => functionId),
        search,
        query.sorting.sortBy ?? null,
        query.sorting.sortDesc,
      ),
    );
    const proposals = await this.proposals.byHolders({
      magistratIds: juridictions.flatMap(({ id }) => (id ? [id] : [])),
    });
    const today = DateOnly.fromInstantInParis(this.clock.now());

    const rows = juridictions.map((juridiction) => {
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
            alertRulesOf('COUR_D_APPEL_FIRST_PRESIDENT'),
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
              title: courDAppelHeadTitle({
                civility: civilityOf(juridiction.civility),
                juridictionLabel: juridiction.juridictionLabel ?? juridiction.juridictionId,
                juridictionTypeId: juridiction.juridictionTypeId,
              }),
            }
          : null,
        status: positionStatusOf({ alertCount: alerts.length, held: !!juridiction.id, vacancy }, today),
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
    const applicationCounts = await this.callsForApplications.internalCountJuridictionApplications({
      juridictionIds: page.map(({ juridiction }) => juridiction.id),
      on: today,
    });

    return {
      ...paginate({
        items: page.map(({ alerts, commentPreview, installationDate, juridiction, magistrat, status }) => ({
          alerts: alerts.map(alertJson),
          applicationCount: applicationCounts.get(juridiction.id) ?? 0,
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

export class ListedCourDAppelFirstPresidentsDto extends createPaginatedZodDto(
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
    status: positionStatusSchema,
  }),
  statusAndAlertFacetsSchema,
) {}
