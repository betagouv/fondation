import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import { stateOf } from '../../domain/listed-application';
import { CALL_POST_GROUPS, callPostGroupsOf } from '../../domain/targeted-posts';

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
        targetCourtTypes: { select: { type: true } },
        targetPositions: {
          orderBy: { rank: 'asc' },
          select: {
            adaptsGuidelines: true,
            chamber: true,
            id: true,
            position: true,
            precision: true,
            profiled: true,
            profiledPostId: true,
          },
        },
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
    // read one by one rather than grouped: whether the nomination of its magistrat closed an application is a rule of
    // the domain, not of SQL
    const applications = await this.db.tx.application.findMany({
      select: {
        courtId: true,
        magistrat: { select: { nominationDate: true } },
        position: true,
        positionChamber: true,
        positionPrecision: true,
        positionProfiled: true,
        status: true,
        submittedAt: true,
        targetPositionId: true,
      } satisfies Prisma.ApplicationSelect,
      where: { callId: query.callId },
    });
    // a post whose applications were all withdrawn or closed still lists, with no active application
    const activeApplicationCounts = new Map<string, number>();
    const today = DateOnly.fromInstantInParis(now);
    for (const application of applications) {
      const post = application.courtId ?? application.targetPositionId;
      const nominatedOn = DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate);
      if (!post || stateOf(application, nominatedOn, today) !== 'ACTIVE') continue;
      activeApplicationCounts.set(post, (activeApplicationCounts.get(post) ?? 0) + 1);
    }
    const activeApplicationCount = (post: string) => activeApplicationCounts.get(post) ?? 0;
    const appliedCourts = await this.db.tx.jurisdiction.findMany({
      select: COURT_SELECT satisfies Prisma.JurisdictionSelect,
      where: { codejur: { in: applications.flatMap(({ courtId }) => courtId ?? []) } },
    });
    // what an application recorded of its post: the call may have removed it since
    const appliedPositions = new Map(
      applications.flatMap(
        ({ position, positionChamber, positionPrecision, positionProfiled, targetPositionId }) =>
          position && targetPositionId
            ? [
                [
                  targetPositionId,
                  {
                    chamber: positionChamber,
                    position,
                    precision: positionPrecision,
                    profiled: positionProfiled === true,
                  },
                ] as const,
              ]
            : [],
      ),
    );

    return {
      groups: callPostGroupsOf(
        {
          targetCourts: call.targetCourts.map(({ adaptsGuidelines, court }) => ({
            ...court,
            adaptsGuidelines,
          })),
          targetCourtTypes: call.targetCourtTypes.map(({ type }) => type),
          targetPositions: call.targetPositions,
          type: call.type,
        },
        openCourts,
        {
          courts: appliedCourts.map((court) => ({
            ...court,
            activeApplicationCount: activeApplicationCount(court.codejur),
          })),
          positions: [...appliedPositions].map(([id, post]) => ({
            ...post,
            activeApplicationCount: activeApplicationCount(id),
            id,
          })),
        },
      ),
    };
  }
}

/** the options of the selectors, one per group: every post of the call, unpaginated */
export class ListedCallForApplicationsPostsDto extends createZodDto(
  z.object({
    groups: z
      .array(
        z.object({
          id: z.enum(CALL_POST_GROUPS),
          /** the label of its selector: « Premier président de cour d'appel » for a general call, « Poste » for another */
          label: z.string(),
          posts: z
            .array(
              z.object({
                /** a withdrawn or closed application excluded: the list of the post still shows it */
                activeApplicationCount: z.number().int(),
                /** the code of a court or the id of a post of the Cour de cassation: the post of the list of its applications */
                id: z.string(),
                /** as displayed: "Président – Tribunal judiciaire de Grasse" for the head of a court or "Conseiller (profilé)" for a post of the Cour de cassation */
                label: z.string(),
              }),
            )
            .meta({
              description:
                'the posts with an active application first, then the others; each part lists the posts the call ' +
                'targets, then those it no longer targets that received applications (a court closed since, a ' +
                'court removed from the call, or a post removed from a call of the Cour de cassation)',
            }),
        }),
      )
      .meta({
        description:
          'a general call splits the heads of the courts of appeal (FIRST_PRESIDENT) from those of the other courts ' +
          '(PRESIDENT), any other call has one group (ALL); a group without any post is left out, so a call without ' +
          'any post has none',
      }),
  }),
) {}
