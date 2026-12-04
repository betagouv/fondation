import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { COURT_OF_CASSATION_POSITIONS } from '../../../shared/court-of-cassation-position.enum';
import { APPLICATION_MAGISTRAT_STATUSES } from '../../domain/application';
import {
  APPLICATION_STATES,
  applicationStateOf,
  magistratStatusOf,
  sortedApplications,
} from '../../domain/listed-application';

@Injectable()
export class ListApplicationsQuery {
  constructor(private readonly db: Db) {}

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
              select: { externalId: true, firstName: true, id: true, lastName: true, marriedName: true },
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

    return paginate({
      items: pageOf(listed, query.pagination).map((application) => {
        const { modifiedOn, status, withdrawnOn } = applicationStateOf(application);
        return {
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
    id: z.uuid(),
    magistrat: z.object({ id: z.uuid(), lolfiId: z.string(), name: z.string() }),
    /** whether the site checked that the magistrat was active when it deposited the application */
    magistratStatus: z.object({ id: z.enum(APPLICATION_MAGISTRAT_STATUSES), label: z.string() }),
    /** the day of the last change of an active application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** a withdrawn application stays listed, inactive */
    status: z.object({ id: z.enum(APPLICATION_STATES), label: z.string() }),
    submittedOn: dateOnlyJsonSchema,
    /** the day of the withdrawal of an inactive application, null for an active one */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
  }),
) {}
