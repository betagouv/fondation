import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import {
  CANDIDATURE_STATES,
  type CandidatureState,
  candidatureStateOf,
  listedStatusOf,
  magistratStatusOf,
  sortedCandidatures,
} from '../../domain/listed-candidature';
import {
  CANDIDATURE_MAGISTRAT_SELECT,
  candidatureMagistratOf,
  candidatureMagistratSchema,
} from '../candidature-magistrat';
import { candidatureMagistratStatusSchema, candidatureStateSchema } from '../candidature-status.dto';

@Injectable()
export class ListCandidaturesQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen candidatures for a post, sorted and split by the rules of the domain */
  async handle(query: {
    appelId: string;
    pagination: Pagination;
    postId: string;
    status: CandidatureState | undefined;
  }): Promise<ListedCandidaturesDto> {
    // a juridiction code is never a uuid
    const isTargetPosition = z.uuid().safeParse(query.postId).success;
    // the appel is read with its candidatures, so that an unknown appel answers 404 as its posts do
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        candidatures: {
          select: {
            changedAt: true,
            id: true,
            magistrat: { select: CANDIDATURE_MAGISTRAT_SELECT },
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
    const received = sortedCandidatures(appel.candidatures).map((candidature) => ({
      candidature,
      state: candidatureStateOf(
        candidature,
        DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
        today,
      ),
    }));
    const listed = query.status ? received.filter(({ state }) => state.status.id === query.status) : received;

    return {
      ...paginate({
        items: pageOf(listed, query.pagination).map(({ candidature, state }) => ({
          closedOn: state.closedOn?.toJson() ?? null,
          id: candidature.id,
          magistrat: candidatureMagistratOf(candidature.magistrat),
          magistratStatus: magistratStatusOf(candidature.magistratStatus),
          modifiedOn: state.modifiedOn?.toJson() ?? null,
          status: listedStatusOf(state.status.id),
          submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt).toJson(),
          withdrawnOn: state.withdrawnOn?.toJson() ?? null,
        })),
        pagination: query.pagination,
        totalCount: listed.length,
      }),
      statuses: CANDIDATURE_STATES.map((id) => ({
        count: received.filter(({ state }) => state.status.id === id).length,
        id,
      })),
    };
  }
}

/** one row per candidature: a magistrat who withdraws then deposits again has two */
export class ListedCandidaturesDto extends createPaginatedZodDto(
  z.object({
    /**
     * the nomination of the magistrat, in the last LOLFI extraction, that closed the candidature: after the day of its
     * deposit and before today. Null otherwise, a nomination still to come included
     */
    closedOn: dateOnlyJsonSchema.nullable(),
    id: z.uuid(),
    magistrat: candidatureMagistratSchema,
    magistratStatus: candidatureMagistratStatusSchema,
    /** the day of the last change of a deposited candidature, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** a withdrawn candidature stays listed, inactive; a withdrawal outweighs a nomination */
    status: candidatureStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** the day of the withdrawal of a withdrawn candidature, null for a deposited one, closed or not */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
  }),
  z.object({
    /** the counts of the tabs: the status filter does not change them */
    statuses: z.array(z.object({ count: z.number().int(), id: z.enum(CANDIDATURE_STATES) })),
  }),
) {}
