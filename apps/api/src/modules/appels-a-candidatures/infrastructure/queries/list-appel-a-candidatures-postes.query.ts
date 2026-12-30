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
import { appliedPostesOf, APPEL_POSTE_GROUPS, appelPosteGroupsOf } from '../../domain/targeted-postes';

const JURIDICTION_SELECT = {
  codejur: true,
  libelle: true,
  typeJur: true,
  ville_jur: true,
} satisfies Prisma.JuridictionSelect;

@Injectable()
export class ListAppelACandidaturesPostesQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: { appelId: string }): Promise<ListedAppelACandidaturesPostesDto> {
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        targetJuridictions: {
          select: { adaptsGuidelines: true, juridiction: { select: JURIDICTION_SELECT } },
        },
        targetJuridictionTypes: { select: { type: true } },
        targetPostes: {
          orderBy: { rank: 'asc' },
          select: {
            adaptsGuidelines: true,
            chamber: true,
            fonction: true,
            id: true,
            posteProfileId: true,
            precision: true,
            profiled: true,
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
    // read one by one rather than grouped: whether the nomination of its magistrat closed a candidature is a rule of
    // the domain, not of SQL
    const candidatures = await this.db.tx.candidature.findMany({
      select: {
        fonction: true,
        juridictionId: true,
        magistrat: { select: { nominationDate: true } },
        posteChamber: true,
        postePrecision: true,
        posteProfiled: true,
        status: true,
        submittedAt: true,
        targetPosteId: true,
      } satisfies Prisma.CandidatureSelect,
      where: { appelId: query.appelId },
    });
    const appliedJuridictions = await this.db.tx.juridiction.findMany({
      select: JURIDICTION_SELECT satisfies Prisma.JuridictionSelect,
      where: { codejur: { in: candidatures.flatMap(({ juridictionId }) => juridictionId ?? []) } },
    });

    return {
      groups: appelPosteGroupsOf(
        {
          targetJuridictions: appel.targetJuridictions.map(({ adaptsGuidelines, juridiction }) => ({
            ...juridiction,
            adaptsGuidelines,
          })),
          targetJuridictionTypes: appel.targetJuridictionTypes.map(({ type }) => type),
          targetPostes: appel.targetPostes,
          type: appel.type,
        },
        openJuridictions,
        appliedPostesOf(candidatures, appliedJuridictions, DateOnly.fromInstantInParis(now)),
      ),
    };
  }
}

/** every poste of the appel by group and without pages: the selector searches among them */
export class ListedAppelACandidaturesPostesDto extends createZodDto(
  z.object({
    groups: z
      .array(
        z.object({
          id: z.enum(APPEL_POSTE_GROUPS),
          /** "Premier président de cour d'appel" for the heads of juridictions or "Poste" for the Cour de cassation */
          label: z.string(),
          postes: z
            .array(
              z.object({
                /** without the withdrawn and closed candidatures */
                activeCandidatureCount: z.number().int(),
                /** withdrawn and closed candidatures included */
                hasCandidatures: z.boolean(),
                /** the code of a juridiction or the id of a poste of the Cour de cassation */
                id: z.string(),
                /** "Président - Tribunal judiciaire de Grasse" or "Conseiller (profilé)" */
                label: z.string(),
                /** under the label of its group: "Tribunal judiciaire de Grasse" */
                shortLabel: z.string(),
              }),
            )
            .meta({
              description:
                'The postes with an active candidature come first. ' +
                'A poste the appel no longer targets stays listed when it received candidatures.',
            }),
        }),
      )
      .meta({
        description:
          "FIRST_PRESIDENT groups the heads of the cours d'appel and PRESIDENT those of the other juridictions. " +
          'ALL groups the postes of the Cour de cassation. A group without postes is left out.',
      }),
  }),
) {}
