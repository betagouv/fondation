import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import { HEAD_FUNCTIONS } from '../../domain/call-for-applications-posts';
import { callPostsOf } from '../../domain/targeted-posts';

const COURT_SELECT = {
  codejur: true,
  libelle: true,
  typeJur: true,
  ville_jur: true,
} satisfies Prisma.JurisdictionSelect;

@Injectable()
export class ListCallForApplicationsPostsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: { callId: string }): Promise<ListedCallForApplicationsPostsDto> {
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        targetCourts: { select: { adaptsGuidelines: true, court: { select: COURT_SELECT } } },
        targetPositions: { select: { adaptsGuidelines: true, position: true } },
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    if (!call) throw new NotFoundException();

    const now = this.clock.now();
    const openCourts =
      call.type === 'GENERAL'
        ? (
            await this.db.tx.jurisdiction.findMany({
              select: { ...COURT_SELECT, dateSuppression: true } satisfies Prisma.JurisdictionSelect,
              where: { typeJur: { in: [...HEADED_BY_CSM_COURT_TYPE_IDS] } },
            })
          ).filter((court) => isOpenCourtHeadedByCsm(court, now))
        : [];
    // a withdrawn application included, as in the list of the applications of a post
    const counts = await this.db.tx.application.groupBy({
      _count: { _all: true },
      by: ['courtId', 'position'],
      where: { callId: query.callId },
    });
    const appliedCourts = await this.db.tx.jurisdiction.findMany({
      select: COURT_SELECT satisfies Prisma.JurisdictionSelect,
      where: { codejur: { in: counts.flatMap(({ courtId }) => courtId ?? []) } },
    });

    return {
      items: callPostsOf(
        {
          guidelinesAdaptedPositions: call.targetPositions
            .filter(({ adaptsGuidelines }) => adaptsGuidelines)
            .map(({ position }) => position),
          targetCourts: call.targetCourts.map(({ adaptsGuidelines, court }) => ({
            ...court,
            adaptsGuidelines,
          })),
          targetPositions: call.targetPositions.map(({ position }) => position),
          type: call.type,
        },
        openCourts,
        {
          courts: appliedCourts.map((court) => ({
            ...court,
            applicationCount: counts.find(({ courtId }) => courtId === court.codejur)!._count._all,
          })),
          positions: counts.flatMap(({ _count, position }) =>
            position ? [{ applicationCount: _count._all, id: position }] : [],
          ),
        },
      ),
    };
  }
}

/** the options of a selector: every post of the call, unpaginated */
export class ListedCallForApplicationsPostsDto extends createZodDto(
  z.object({
    items: z
      .array(
        z.object({
          /** a withdrawn application included */
          applicationCount: z.number().int(),
          /** the head of a court, null for a position of the Cour de cassation */
          function: z.object({ id: z.enum(HEAD_FUNCTIONS), label: z.string() }).nullable(),
          /** the code of a court, or a position of the Cour de cassation: the post of the list of its applications */
          id: z.string(),
          label: z.string(),
        }),
      )
      .meta({
        description:
          'the posts the call targets, then those it no longer targets that received applications (a court closed ' +
          'since, a court or a position removed from the call)',
      }),
  }),
) {}
