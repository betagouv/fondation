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
import { canScheduleAudition } from '../../../../shared/policies/proposition.policies';
import { canReadSession } from '../../../../shared/policies/session.policies';
import { PropositionOutcome, type PropositionOutcomeEnum } from '../../../../shared/proposition-outcome.enum';
import type { RoleEnum } from '../../../../shared/role.enum';

import { AffectationVersionFinder } from './affectation-version.finder';
import { AuditionsSeenFinder } from './auditions-seen.finder';
import { type SessionStatus, SessionStatusesFinder } from './session-statuses.finder';

export type HydratedProposition = {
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
  outcome: { value: PropositionOutcomeEnum; comment: string | null } | null;
  targetedGrade: string | null;
  targetedPoste: string | null;
};

export type FoundProposition = {
  currentPoste: string | null;
  detectedMagistrat: { firstName: string; lastName: string } | null;
  detectedMagistratId: string | null;
  grade: string | null;
  // the displayed name: the detected magistrat's when there is one, the imported one otherwise
  name: string;
  number: number | null;
  sessionId: string;
  targetedGrade: string | null;
  targetedPoste: string | null;
};

export type MagistratProposition = {
  id: string;
  magistratId: string;
  number: number | null;
  session: { date: DateOnly; id: string; name: string };
  targetedGrade: string | null;
  targetedPoste: string | null;
  targetedPosteId: number | null;
};

@Injectable()
export class HydratedPropositionsFinder {
  constructor(
    private readonly auditionsSeen: AuditionsSeenFinder,
    private readonly db: Db,
    private readonly sessionStatuses: SessionStatusesFinder,
    private readonly versions: AffectationVersionFinder,
  ) {}

  @Transactional()
  async byIds(query: { propositionIds: readonly string[] }): Promise<Map<string, FoundProposition>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: {
        currentPoste: true,
        detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
        detectedMagistratId: true,
        grade: true,
        id: true,
        name: true,
        number: true,
        sessionId: true,
        targetedGrade: true,
        targetedPoste: true,
      } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });

    return new Map(
      propositions.map(({ detectedMagistrat, id, ...proposition }) => [
        id,
        {
          ...proposition,
          detectedMagistrat: detectedMagistrat && {
            firstName: detectedMagistrat.firstName,
            lastName: detectedMagistrat.lastName,
          },
          name: proposedMagistratName({ detectedMagistrat, name: proposition.name }),
        },
      ]),
    );
  }

  /** the propositions where each magistrat is proposed, by magistrat; propositions of deleted sessions are left out */
  @Transactional()
  async byProposedMagistrats(query: {
    magistratIds: readonly string[];
  }): Promise<Map<string, MagistratProposition[]>> {
    assertPgParams(query.magistratIds);

    const propositions = await this.db.tx.proposition.findMany({
      orderBy: [{ session: { date: 'asc' } }, { number: { nulls: 'last', sort: 'asc' } }],
      select: {
        detectedMagistratId: true,
        detectedTargetedPosteId: true,
        id: true,
        number: true,
        session: { select: { date: true, id: true, name: true } },
        targetedGrade: true,
        targetedPoste: true,
      } satisfies Prisma.PropositionSelect,
      where: { detectedMagistratId: { in: [...query.magistratIds] }, session: { deletedAt: null } },
    });

    return Map.groupBy(
      // the filter on the magistrats already leaves out the propositions without one
      propositions.flatMap(({ detectedMagistratId, detectedTargetedPosteId, session, ...proposition }) =>
        detectedMagistratId === null
          ? []
          : [
              {
                ...proposition,
                magistratId: detectedMagistratId,
                session: { ...session, date: DateOnly.fromUtcDate(session.date) },
                targetedPosteId: detectedTargetedPosteId,
              },
            ],
      ),
      ({ magistratId }) => magistratId,
    );
  }

  /** propositions of deleted sessions are left out */
  @Transactional()
  async sort(query: { propositionIds: readonly string[] }): Promise<string[]> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      orderBy: [{ session: { date: 'desc' } }, { number: { nulls: 'last', sort: 'asc' } }],
      select: { id: true } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] }, session: { deletedAt: null } },
    });

    return propositions.map(({ id }) => id);
  }

  @Transactional()
  async hydrate(query: {
    propositionIds: readonly string[];
    role: RoleEnum;
  }): Promise<HydratedProposition[]> {
    assertPgParams(query.propositionIds);

    const rawPropositions = await this.db.tx.proposition.findMany({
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
        targetedPoste: true,
      } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });
    const rapporteurs = await this.versions.findPublishedRapporteurs(query);

    // the caller's order is kept, a sorted page stays sorted
    const rawPropositionsById = new Map(rawPropositions.map((proposition) => [proposition.id, proposition]));
    const propositions = query.propositionIds.flatMap((id) => {
      const proposition = rawPropositionsById.get(id);
      return proposition ? [{ ...proposition, rapporteurs: rapporteurs.get(id) ?? [] }] : [];
    });

    const sessionIds = Array.from(new Set(propositions.map(({ session }) => session.id)));
    const statuses = await this.sessionStatuses.find({ sessionIds });
    const auditions = await this.auditionsSeen.findPropositions(query);

    return propositions.map((proposition) => {
      const audition = auditions.get(proposition.id);
      assert.ok(audition, `no audition seen for the proposition ${proposition.id}`);
      const status = statuses.get(proposition.session.id);
      assert.ok(status, `no status for the session ${proposition.session.id}`);

      return {
        ...audition,
        canScheduleAudition: canScheduleAudition(proposition, {
          isArchived: !!proposition.session.archivedAt,
        }),
        id: proposition.id,
        name: proposition.name,
        number: proposition.number,
        outcome: proposition.outcome
          ? {
              comment: PropositionOutcome.commentSeenBy({
                comment: proposition.outcomeComment,
                role: query.role,
              }),
              value: proposition.outcome,
            }
          : null,
        rapporteurs: proposition.rapporteurs,
        session: {
          canOpen: canReadSession(proposition.session, query),
          date: DateOnly.fromUtcDate(proposition.session.date).toJson(),
          formation: prismaFormationEnumToFormationEnum(proposition.session.formation),
          id: proposition.session.id,
          name: proposition.session.name,
          status,
        },
        targetedGrade: proposition.targetedGrade,
        targetedPoste: proposition.targetedPoste,
      };
    });
  }
}
