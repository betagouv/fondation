import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import { callForApplicationsTypeOf, targetLabelOf } from '../../domain/call-for-applications';
import {
  CALL_FOR_APPLICATIONS_PERIODS,
  callForApplicationsPeriodOf,
  isVisibleToCandidates,
  periodOf,
} from '../../domain/call-for-applications-period';
import { HEAD_FUNCTIONS, targetedPostsOf } from '../../domain/targeted-posts';
import { callForApplicationsTypeSchema, targetPositionSchema } from '../call-for-applications.dto';

import { CALL_SELECT, callOf } from './call-for-applications-item';

/** the day of a date column, which Prisma gives at midnight UTC */
function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class ListPublishedCallsForApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** read whole: a few dozen calls a year, and the site needs them all to see one leave the list */
  @Transactional()
  async handle(): Promise<ListedPublishedCallsForApplicationsDto> {
    const now = this.clock.now();
    const today = DateOnly.fromInstantInParis(now);
    const rows = await this.db.tx.callForApplications.findMany({
      orderBy: [{ publishedOn: 'desc' }, { id: 'asc' }],
      select: CALL_SELECT satisfies Prisma.CallForApplicationsSelect,
    });
    // the call as Fondation shows it, its label included, and the courts it targets with their type for their head
    const calls = rows
      .map((row) => ({
        ...callOf(row),
        courts: row.targetCourts.map(({ adaptsGuidelines, court }) => ({ ...court, adaptsGuidelines })),
      }))
      .filter((call) => isVisibleToCandidates(call, today));
    const openCourts = calls.some(({ type }) => type === 'GENERAL')
      ? (
          await this.db.tx.jurisdiction.findMany({
            select: {
              codejur: true,
              dateSuppression: true,
              libelle: true,
              typeJur: true,
              ville_jur: true,
            } satisfies Prisma.JurisdictionSelect,
            where: { typeJur: { in: [...HEADED_BY_CSM_COURT_TYPE_IDS] } },
          })
        ).filter((court) => isOpenCourtHeadedByCsm(court, now))
      : [];
    const lastChanges = await this.db.tx.callForApplicationsChange.groupBy({
      _max: { at: true },
      by: ['callId'],
      where: { callId: { in: calls.map(({ id }) => id) } },
    });

    return {
      items: calls.map((call) => {
        const posts = targetedPostsOf({ ...call, targetCourts: call.courts }, openCourts);
        const updatedAt = lastChanges.find(({ callId }) => callId === call.id)?._max.at;
        return {
          deadline: call.deadline ? dayOf(call.deadline.toDate()) : null,
          documents: [],
          id: call.id,
          period: callForApplicationsPeriodOf(periodOf(call, today)),
          publishedOn: dayOf(call.publishedOn!.toDate()),
          target: {
            courts: posts.courts,
            label: targetLabelOf(call),
            positions: posts.positions,
          },
          type: callForApplicationsTypeOf(call.type),
          // every call is journaled from its creation
          updatedAt: updatedAt!.toISOString(),
        };
      }),
    };
  }
}

export class ListedPublishedCallsForApplicationsDto extends createZodDto(
  z.object({
    /** the latest publication first */
    items: z.array(
      z.object({
        /** the last day to apply (in Paris), included */
        deadline: z.iso.date().nullable(),
        /** the template and the annexes of the call (none yet) */
        documents: z.array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            type: z.object({ id: z.enum(['TEMPLATE', 'ANNEX']), label: z.string() }),
            /** the route that downloads it */
            url: z.string(),
            /** changes when the file changes: the site downloads it again only then */
            updatedAt: z.iso.datetime(),
          }),
        ),
        id: z.uuid(),
        /**
         * - `ONGOING`: until the deadline, included
         * - `PAST`: after it
         */
        period: z.object({ id: z.enum(CALL_FOR_APPLICATIONS_PERIODS), label: z.string() }),
        /** the day the call opened (in Paris) */
        publishedOn: z.iso.date(),
        target: z.object({
          /**
           * the courts whose head the call targets: every court of appeal and judicial court for a `GENERAL` call,
           * the courts picked for a `SPECIFIC` one, none for a `CCASS` one. Their ids are the codes of the courts in
           * LOLFI
           */
          courts: z.array(
            z.object({
              /** whether the call waives, for this court, the time on the current post the management guidelines ask */
              adaptsGuidelines: z.boolean(),
              /** the head of the court, the post a candidate applies to */
              function: z.object({ id: z.enum(HEAD_FUNCTIONS), label: z.string() }),
              id: z.string(),
              label: z.string(),
            }),
          ),
          /** what the call targets, ready to show */
          label: z.string(),
          /** the positions of the Cour de cassation a `CCASS` call targets, none for another call */
          positions: z.array(targetPositionSchema),
        }),
        type: callForApplicationsTypeSchema,
        /** changes on each change of the call: the site takes back only the calls that changed */
        updatedAt: z.iso.datetime(),
      }),
    ),
  }),
) {}
