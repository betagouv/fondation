import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import {
  APPLICATION_STATES,
  type ApplicationState,
  applicationStateOf,
  listedStatusOf,
  magistratStatusOf,
  sortedApplications,
} from '../../domain/listed-application';
import {
  APPLICATION_MAGISTRAT_SELECT,
  applicationMagistratOf,
  applicationMagistratSchema,
} from '../application-magistrat';
import { applicationMagistratStatusSchema, applicationStateSchema } from '../application-status.dto';

@Injectable()
export class ListApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen applications for a post, sorted and split by the rules of the domain */
  async handle(query: {
    appelId: string;
    pagination: Pagination;
    postId: string;
    status: ApplicationState | undefined;
  }): Promise<ListedApplicationsDto> {
    // a juridiction code is never a uuid
    const isTargetPosition = z.uuid().safeParse(query.postId).success;
    // the appel is read with its applications, so that an unknown appel answers 404 as its posts do
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        applications: {
          select: {
            changedAt: true,
            id: true,
            magistrat: { select: APPLICATION_MAGISTRAT_SELECT },
            magistratStatus: true,
            replacedAt: true,
            status: true,
            submittedAt: true,
          },
          // the post is the head of a juridiction or a post of the Cour de cassation: an unknown one matches nothing
          where: isTargetPosition ? { targetPositionId: query.postId } : { juridictionId: query.postId },
        },
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.appelId },
    });
    if (!appel) throw new NotFoundException();
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const received = sortedApplications(appel.applications).map((application) => ({
      application,
      state: applicationStateOf(
        application,
        DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
        today,
      ),
    }));
    const listed = query.status ? received.filter(({ state }) => state.status.id === query.status) : received;

    return {
      ...paginate({
        items: pageOf(listed, query.pagination).map(({ application, state }) => ({
          closedOn: state.closedOn?.toJson() ?? null,
          id: application.id,
          magistrat: applicationMagistratOf(application.magistrat),
          magistratStatus: magistratStatusOf(application.magistratStatus),
          modifiedOn: state.modifiedOn?.toJson() ?? null,
          status: listedStatusOf(state.status.id),
          submittedOn: DateOnly.fromInstantInParis(application.submittedAt).toJson(),
          withdrawnOn: state.withdrawnOn?.toJson() ?? null,
        })),
        pagination: query.pagination,
        totalCount: listed.length,
      }),
      statuses: APPLICATION_STATES.map((id) => ({
        count: received.filter(({ state }) => state.status.id === id).length,
        id,
      })),
    };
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
    magistrat: applicationMagistratSchema,
    magistratStatus: applicationMagistratStatusSchema,
    /** the day of the last change of a deposited application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** a withdrawn application stays listed, inactive; a withdrawal outweighs a nomination */
    status: applicationStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** the day of the withdrawal of a withdrawn application, null for a deposited one, closed or not */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
  }),
  z.object({
    /** the counts of the tabs: the status filter does not change them */
    statuses: z.array(z.object({ count: z.number().int(), id: z.enum(APPLICATION_STATES) })),
  }),
) {}
