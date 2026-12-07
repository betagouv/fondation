import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { COURT_OF_CASSATION_POSITIONS } from '../../../shared/court-of-cassation-position.enum';
import { applicationStateOf, magistratStatusOf, sortedApplications } from '../../domain/listed-application';
import { applicationMagistratStatusSchema, applicationStateSchema } from '../application-status.dto';

@Injectable()
export class ListApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen applications for a post, sorted and split by the rules of the domain */
  async handle(query: {
    callId: string;
    pagination: Pagination;
    postId: string;
  }): Promise<ListedApplicationsDto> {
    const position = COURT_OF_CASSATION_POSITIONS.find((id) => id === query.postId);
    // the call is read with its applications, so that an unknown call answers 404 as its posts do
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        applications: {
          select: {
            changedAt: true,
            id: true,
            magistrat: {
              select: {
                externalId: true,
                firstName: true,
                id: true,
                lastName: true,
                marriedName: true,
                nominationDate: true,
              },
            },
            magistratStatus: true,
            replacedAt: true,
            status: true,
            submittedAt: true,
          },
          // the post is the head of a court or a position of the Cour de cassation: an unknown one matches nothing
          where: position ? { position } : { courtId: query.postId },
        },
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    if (!call) throw new NotFoundException();
    const listed = sortedApplications(call.applications);
    const today = DateOnly.fromInstantInParis(this.clock.now());

    return paginate({
      items: pageOf(listed, query.pagination).map((application) => {
        const { closedOn, modifiedOn, status, withdrawnOn } = applicationStateOf(
          application,
          DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
          today,
        );
        return {
          closedOn: closedOn?.toJson() ?? null,
          id: application.id,
          magistrat: {
            id: application.magistrat.id,
            lolfiId: application.magistrat.externalId,
            name: magistratFullName(application.magistrat),
          },
          magistratStatus: magistratStatusOf(application.magistratStatus),
          modifiedOn: modifiedOn?.toJson() ?? null,
          status,
          submittedOn: DateOnly.fromInstantInParis(application.submittedAt).toJson(),
          withdrawnOn: withdrawnOn?.toJson() ?? null,
        };
      }),
      pagination: query.pagination,
      totalCount: listed.length,
    });
  }
}

/** one row per application: a magistrat who withdraws then deposits again has two */
export class ListedApplicationsDto extends createPaginatedZodDto(
  z.object({
    /**
     * the nomination of the magistrat, in the last LOLFI extraction, that closed the application: after the day of its
     * deposit and before today. Null otherwise, a nomination still to come included
     */
    closedOn: dateOnlyJsonSchema.nullable(),
    id: z.uuid(),
    magistrat: z.object({ id: z.uuid(), lolfiId: z.string(), name: z.string() }),
    magistratStatus: applicationMagistratStatusSchema,
    /** the day of the last change of a deposited application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** a withdrawn application stays listed, inactive; a withdrawal outweighs a nomination */
    status: applicationStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** the day of the withdrawal of a withdrawn application, null for a deposited one, closed or not */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
  }),
) {}
