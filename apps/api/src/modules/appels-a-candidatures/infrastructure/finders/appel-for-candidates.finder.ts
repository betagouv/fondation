import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { isOpenJuridictionHeadedByCsm } from '../../../shared/juridiction';
import type { AppelForCandidates } from '../../domain/application';

const JURIDICTION_SELECT = { codejur: true, libelle: true, typeJur: true, ville_jur: true } as const;

@Injectable()
export class AppelForCandidatesFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** the appel an application names, with the juridiction it targets for a general appel, and whether its magistrat exists */
  @Transactional(Propagation.Mandatory)
  async find(application: {
    appelId: string;
    magistratId: string;
    targetId: string;
  }): Promise<{ appel: AppelForCandidates | null; magistratKnown: boolean }> {
    const row = await this.db.tx.appelACandidatures.findUnique({
      select: {
        deadline: true,
        publishedOn: true,
        status: true,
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
      where: { id: application.appelId },
    });
    // a general appel targets every open juridiction of the types it picks: only the one asked for is read
    const juridiction =
      row?.type === 'GENERAL'
        ? await this.db.tx.juridiction.findUnique({
            select: { ...JURIDICTION_SELECT, dateSuppression: true } satisfies Prisma.JuridictionSelect,
            where: { codejur: application.targetId },
          })
        : null;
    const openJuridictions =
      juridiction && isOpenJuridictionHeadedByCsm(juridiction, this.clock.now()) ? [juridiction] : [];
    const magistrat = await this.db.tx.magistrat.findUnique({
      select: { id: true } satisfies Prisma.MagistratSelect,
      where: { id: application.magistratId },
    });

    return {
      appel: row && {
        ...row,
        deadline: DateOnly.fromOptionalUtcDate(row.deadline),
        openJuridictions,
        publishedOn: DateOnly.fromOptionalUtcDate(row.publishedOn),
        targetJuridictions: row.targetJuridictions.map(({ adaptsGuidelines, juridiction }) => ({
          ...juridiction,
          adaptsGuidelines,
        })),
        targetJuridictionTypes: row.targetJuridictionTypes.map(({ type }) => type),
      },
      magistratKnown: magistrat !== null,
    };
  }
}
