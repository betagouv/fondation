import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import { appliedPostsOf, CALL_POST_GROUPS, callPostGroupsOf } from '../../domain/targeted-posts';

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
    const appliedCourts = await this.db.tx.jurisdiction.findMany({
      select: COURT_SELECT satisfies Prisma.JurisdictionSelect,
      where: { codejur: { in: applications.flatMap(({ courtId }) => courtId ?? []) } },
    });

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
        appliedPostsOf(applications, appliedCourts, DateOnly.fromInstantInParis(now)),
      ),
    };
  }
}

/** every post of the call by group and without pages: the selector searches among them */
export class ListedCallForApplicationsPostsDto extends createZodDto(
  z.object({
    groups: z
      .array(
        z.object({
          id: z.enum(CALL_POST_GROUPS),
          /** "Premier président de cour d'appel" for the heads of courts or "Poste" for the Cour de cassation */
          label: z.string(),
          posts: z
            .array(
              z.object({
                /** without the withdrawn and closed applications */
                activeApplicationCount: z.number().int(),
                /** withdrawn and closed applications included */
                hasApplications: z.boolean(),
                /** the code of a court or the id of a post of the Cour de cassation */
                id: z.string(),
                /** "Président - Tribunal judiciaire de Grasse" or "Conseiller (profilé)" */
                label: z.string(),
                /** under the label of its group: "Tribunal judiciaire de Grasse" */
                shortLabel: z.string(),
              }),
            )
            .meta({
              description:
                'The posts with an active application come first. ' +
                'A post the call no longer targets stays listed when it received applications.',
            }),
        }),
      )
      .meta({
        description:
          'FIRST_PRESIDENT groups the heads of the courts of appeal and PRESIDENT those of the other courts. ' +
          'ALL groups the posts of the Cour de cassation. A group without posts is left out.',
      }),
  }),
) {}
