import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS } from '../../../shared/court';
import type { CallForCandidates } from '../../domain/application';

const COURT_SELECT = { codejur: true, libelle: true, typeJur: true, ville_jur: true } as const;

@Injectable()
export class CallForCandidatesFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** the call an application names, with the court it targets for a general call, and whether its magistrat exists */
  @Transactional(Propagation.Mandatory)
  async find(application: {
    callId: string;
    magistratId: string;
    targetId: string;
  }): Promise<{ call: CallForCandidates | null; magistratKnown: boolean }> {
    const row = await this.db.tx.callForApplications.findUnique({
      select: {
        deadline: true,
        publishedOn: true,
        status: true,
        targetCourts: { select: { adaptsGuidelines: true, court: { select: COURT_SELECT } } },
        targetPositions: { select: { position: true } },
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: application.callId },
    });
    // a general call targets every open court: only the one asked for is read
    const openCourts =
      row?.type === 'GENERAL'
        ? await this.db.tx.jurisdiction.findMany({
            select: COURT_SELECT satisfies Prisma.JurisdictionSelect,
            where: {
              OR: [{ dateSuppression: null }, { dateSuppression: { gt: this.clock.now() } }],
              codejur: application.targetId,
              typeJur: { in: [...HEADED_BY_CSM_COURT_TYPE_IDS] },
            },
          })
        : [];
    const magistrat = await this.db.tx.magistrat.findUnique({
      select: { id: true } satisfies Prisma.MagistratSelect,
      where: { id: application.magistratId },
    });

    return {
      call: row && {
        ...row,
        deadline: DateOnly.fromOptionalUtcDate(row.deadline),
        openCourts,
        publishedOn: DateOnly.fromOptionalUtcDate(row.publishedOn),
        targetCourts: row.targetCourts.map(({ adaptsGuidelines, court }) => ({ ...court, adaptsGuidelines })),
        targetPositions: row.targetPositions.map(({ position }) => position),
      },
      magistratKnown: magistrat !== null,
    };
  }
}
