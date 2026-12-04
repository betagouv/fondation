import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import { stateOf } from '../../domain/listed-application';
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
    // by status: a post whose applications were all withdrawn still lists, with no active application
    const counts = await this.db.tx.application.groupBy({
      _count: { _all: true },
      by: ['courtId', 'position', 'status'],
      where: { callId: query.callId },
    });
    const activeApplicationCount = (post: string) =>
      counts
        .filter(
          ({ courtId, position, status }) => (courtId ?? position) === post && stateOf(status) === 'ACTIVE',
        )
        .reduce((total, { _count }) => total + _count._all, 0);
    const appliedCourts = await this.db.tx.jurisdiction.findMany({
      select: COURT_SELECT satisfies Prisma.JurisdictionSelect,
      where: { codejur: { in: counts.flatMap(({ courtId }) => courtId ?? []) } },
    });
    const appliedPositions = new Set(counts.flatMap(({ position }) => position ?? []));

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
            activeApplicationCount: activeApplicationCount(court.codejur),
          })),
          positions: [...appliedPositions].map((id) => ({
            activeApplicationCount: activeApplicationCount(id),
            id,
          })),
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
          /** a withdrawn application excluded: the list of the post still shows it, inactive */
          activeApplicationCount: z.number().int(),
          /** the code of a court, or a position of the Cour de cassation: the post of the list of its applications */
          id: z.string(),
          /** as displayed: « Président – Tribunal judiciaire de Grasse » for the head of a court, or a position */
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
