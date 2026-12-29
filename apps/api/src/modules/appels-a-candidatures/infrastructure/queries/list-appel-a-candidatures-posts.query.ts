import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  HEADED_BY_CSM_JURIDICTION_TYPE_IDS,
  isOpenJuridictionHeadedByCsm,
} from '../../../shared/juridiction';
import { appliedPostsOf, APPEL_POST_GROUPS, appelPostGroupsOf } from '../../domain/targeted-posts';

const JURIDICTION_SELECT = {
  codejur: true,
  libelle: true,
  typeJur: true,
  ville_jur: true,
} satisfies Prisma.JuridictionSelect;

@Injectable()
export class ListAppelACandidaturesPostsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: { appelId: string }): Promise<ListedAppelACandidaturesPostsDto> {
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        targetJuridictions: {
          select: { adaptsGuidelines: true, juridiction: { select: JURIDICTION_SELECT } },
        },
        targetJuridictionTypes: { select: { type: true } },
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
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.appelId },
    });
    if (!appel) throw new NotFoundException();

    const now = this.clock.now();
    const openJuridictions =
      appel.type === 'GENERAL'
        ? (
            await this.db.tx.juridiction.findMany({
              select: { ...JURIDICTION_SELECT, dateSuppression: true } satisfies Prisma.JuridictionSelect,
              where: { typeJur: { in: [...HEADED_BY_CSM_JURIDICTION_TYPE_IDS] } },
            })
          ).filter((juridiction) => isOpenJuridictionHeadedByCsm(juridiction, now))
        : [];
    // read one by one rather than grouped: whether the nomination of its magistrat closed an application is a rule of
    // the domain, not of SQL
    const applications = await this.db.tx.application.findMany({
      select: {
        juridictionId: true,
        magistrat: { select: { nominationDate: true } },
        position: true,
        positionChamber: true,
        positionPrecision: true,
        positionProfiled: true,
        status: true,
        submittedAt: true,
        targetPositionId: true,
      } satisfies Prisma.ApplicationSelect,
      where: { appelId: query.appelId },
    });
    const appliedJuridictions = await this.db.tx.juridiction.findMany({
      select: JURIDICTION_SELECT satisfies Prisma.JuridictionSelect,
      where: { codejur: { in: applications.flatMap(({ juridictionId }) => juridictionId ?? []) } },
    });

    return {
      groups: appelPostGroupsOf(
        {
          targetJuridictions: appel.targetJuridictions.map(({ adaptsGuidelines, juridiction }) => ({
            ...juridiction,
            adaptsGuidelines,
          })),
          targetJuridictionTypes: appel.targetJuridictionTypes.map(({ type }) => type),
          targetPositions: appel.targetPositions,
          type: appel.type,
        },
        openJuridictions,
        appliedPostsOf(applications, appliedJuridictions, DateOnly.fromInstantInParis(now)),
      ),
    };
  }
}

/** every post of the appel by group and without pages: the selector searches among them */
export class ListedAppelACandidaturesPostsDto extends createZodDto(
  z.object({
    groups: z
      .array(
        z.object({
          id: z.enum(APPEL_POST_GROUPS),
          /** "Premier président de cour d'appel" for the heads of juridictions or "Poste" for the Cour de cassation */
          label: z.string(),
          posts: z
            .array(
              z.object({
                /** without the withdrawn and closed applications */
                activeApplicationCount: z.number().int(),
                /** withdrawn and closed applications included */
                hasApplications: z.boolean(),
                /** the code of a juridiction or the id of a post of the Cour de cassation */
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
                'A post the appel no longer targets stays listed when it received applications.',
            }),
        }),
      )
      .meta({
        description:
          "FIRST_PRESIDENT groups the heads of the cours d'appel and PRESIDENT those of the other juridictions. " +
          'ALL groups the posts of the Cour de cassation. A group without posts is left out.',
      }),
  }),
) {}
