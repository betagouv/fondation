import assert from 'node:assert';

import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DateOnly, type DateOnlyJson } from '../../../../../utils/date-only';
import type { TimeOnly } from '../../../../../utils/time-only';
import { Db } from '../../../../framework/database';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import {
  NominationFileOutcome,
  type NominationFileOutcomeEnum,
} from '../../../../shared/nomination-file-outcome.enum';
import { canScheduleAudition } from '../../../../shared/policies/nomination-file.policies';
import { canReadSession } from '../../../../shared/policies/session.policies';
import type { RoleEnum } from '../../../../shared/role.enum';

import { AffectationVersionFinder } from './affectation-version.finder';
import { AuditionsSeenFinder } from './auditions-seen.finder';
import { type SessionStatus, SessionStatusesFinder } from './session-statuses.finder';

export type HydratedNominationFile = {
  id: string;
  name: string;
  number: number | null;
  rapporteurs: { id: string; firstName: string; lastName: string }[];
  session: {
    canOpen: boolean;
    date: DateOnlyJson;
    formation: FormationEnum;
    id: string;
    name: string;
    status: SessionStatus;
  };
  auditionDate: DateOnlyJson | null;
  auditionRequired: boolean;
  auditionTime: TimeOnly | null;
  canScheduleAudition: boolean;
  outcome: { value: NominationFileOutcomeEnum; comment: string | null } | null;
  targetedGrade: string | null;
  targetedPosition: string | null;
};

export type FoundNominationFile = {
  currentPosition: string | null;
  detectedMagistrat: { firstName: string; lastName: string } | null;
  detectedMagistratId: string | null;
  grade: string | null;
  // the displayed name: the detected magistrat's when there is one, the imported one otherwise
  name: string;
  number: number | null;
  sessionId: string;
  targetedGrade: string | null;
  targetedPosition: string | null;
};

export type MagistratProposition = {
  id: string;
  magistratId: string;
  number: number | null;
  session: { date: DateOnly; id: string; name: string };
  targetedGrade: string | null;
  targetedPosition: string | null;
  targetedPositionId: number | null;
};

@Injectable()
export class HydratedNominationFilesFinder {
  constructor(
    private readonly auditionsSeen: AuditionsSeenFinder,
    private readonly db: Db,
    private readonly sessionStatuses: SessionStatusesFinder,
    private readonly versions: AffectationVersionFinder,
  ) {}

  @Transactional()
  async byIds(query: { nominationFileIds: readonly string[] }): Promise<Map<string, FoundNominationFile>> {
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: {
        currentPosition: true,
        detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
        detectedMagistratId: true,
        grade: true,
        id: true,
        name: true,
        number: true,
        sessionId: true,
        targetedGrade: true,
        targetedPosition: true,
      } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] } },
    });

    return new Map(
      files.map(({ detectedMagistrat, id, ...file }) => [
        id,
        {
          ...file,
          detectedMagistrat: detectedMagistrat && {
            firstName: detectedMagistrat.firstName,
            lastName: detectedMagistrat.lastName,
          },
          name: proposedMagistratName({ detectedMagistrat, name: file.name }),
        },
      ]),
    );
  }

  /** the files where each magistrat is proposed, by magistrat; files of deleted sessions are left out */
  @Transactional()
  async byProposedMagistrats(query: {
    magistratIds: readonly string[];
  }): Promise<Map<string, MagistratProposition[]>> {
    assertPgParams(query.magistratIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      orderBy: [{ session: { date: 'asc' } }, { number: { nulls: 'last', sort: 'asc' } }],
      select: {
        detectedMagistratId: true,
        detectedTargetedPositionId: true,
        id: true,
        number: true,
        session: { select: { date: true, id: true, name: true } },
        targetedGrade: true,
        targetedPosition: true,
      } satisfies Prisma.DossierDeNominationSelect,
      where: { detectedMagistratId: { in: [...query.magistratIds] }, session: { deletedAt: null } },
    });

    return Map.groupBy(
      // the filter on the magistrats already leaves out the files without one
      files.flatMap(({ detectedMagistratId, detectedTargetedPositionId, session, ...file }) =>
        detectedMagistratId === null
          ? []
          : [
              {
                ...file,
                magistratId: detectedMagistratId,
                session: { ...session, date: DateOnly.fromUtcDate(session.date) },
                targetedPositionId: detectedTargetedPositionId,
              },
            ],
      ),
      ({ magistratId }) => magistratId,
    );
  }

  /** files of deleted sessions are left out */
  @Transactional()
  async sort(query: { nominationFileIds: readonly string[] }): Promise<string[]> {
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      orderBy: [{ session: { date: 'desc' } }, { number: { nulls: 'last', sort: 'asc' } }],
      select: { id: true } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] }, session: { deletedAt: null } },
    });

    return files.map(({ id }) => id);
  }

  @Transactional()
  async hydrate(query: {
    nominationFileIds: readonly string[];
    role: RoleEnum;
  }): Promise<HydratedNominationFile[]> {
    assertPgParams(query.nominationFileIds);

    const rawFiles = await this.db.tx.dossierDeNomination.findMany({
      select: {
        id: true,
        name: true,
        number: true,
        outcome: true,
        outcomeComment: true,
        session: {
          select: {
            archivedAt: true,
            date: true,
            formation: true,
            id: true,
            name: true,
          },
        },
        targetedGrade: true,
        targetedPosition: true,
      } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] } },
    });
    const rapporteurs = await this.versions.findPublishedRapporteurs(query);

    // the caller's order is kept, a sorted page stays sorted
    const rawFilesById = new Map(rawFiles.map((file) => [file.id, file]));
    const files = query.nominationFileIds.flatMap((id) => {
      const file = rawFilesById.get(id);
      return file ? [{ ...file, rapporteurs: rapporteurs.get(id) ?? [] }] : [];
    });

    const sessionIds = Array.from(new Set(files.map(({ session }) => session.id)));
    const statuses = await this.sessionStatuses.find({ sessionIds });
    const auditions = await this.auditionsSeen.findNominationFiles(query);

    return files.map((file) => {
      const audition = auditions.get(file.id);
      assert.ok(audition, `no audition seen for the nomination file ${file.id}`);
      const status = statuses.get(file.session.id);
      assert.ok(status, `no status for the session ${file.session.id}`);

      return {
        ...audition,
        canScheduleAudition: canScheduleAudition(file, { isArchived: !!file.session.archivedAt }),
        id: file.id,
        name: file.name,
        number: file.number,
        outcome: file.outcome
          ? {
              comment: NominationFileOutcome.commentSeenBy({
                comment: file.outcomeComment,
                role: query.role,
              }),
              value: file.outcome,
            }
          : null,
        rapporteurs: file.rapporteurs,
        session: {
          canOpen: canReadSession(file.session, query),
          date: DateOnly.fromUtcDate(file.session.date).toJson(),
          formation: prismaFormationEnumToFormationEnum(file.session.formation),
          id: file.session.id,
          name: file.session.name,
          status,
        },
        targetedGrade: file.targetedGrade,
        targetedPosition: file.targetedPosition,
      };
    });
  }
}
