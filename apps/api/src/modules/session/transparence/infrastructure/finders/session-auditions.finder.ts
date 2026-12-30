import assert from 'node:assert';

import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { type AuditionSchedule, isPastAudition } from '../../../../../utils/audition-schedule';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import { MagistratService } from '../../../../magistrat/magistrat.service';
import { ObservationService } from '../../../../observation/observation.service';
import { canScheduleAudition } from '../../../../shared/policies/proposition.policies';
import { canReadSession } from '../../../../shared/policies/session.policies';
import { isSecretariat, type RoleEnum } from '../../../../shared/role.enum';

import { AffectationVersionFinder } from './affectation-version.finder';
import { AuditionsSeenFinder } from './auditions-seen.finder';

const AUDITION_ROLES = ['OBSERVANT', 'PROPOSED'] as const;
export type AuditionRole = (typeof AUDITION_ROLES)[number];

type Rapporteur = { firstName: string; id: string; lastName: string };

export type SessionAudition = {
  audition: AuditionSchedule | null;
  contact: { email: string | null; phoneNumber: { label: string | null; number: string } | null } | null;
  id: string;
  magistrat: { currentPoste: string | null; id: string | null; name: string };
  propositions: { label: string; observationId: string | null; propositionId: string }[];
  rapporteurs: Rapporteur[];
  role: AuditionRole;
};

// a proposed magistrat is heard on their proposition, an observant once for all their observations:
// the same person may be heard twice in a session, in two rows. An audition leaves the list once it is past
@Injectable()
export class SessionAuditionsFinder {
  constructor(
    private readonly auditionsSeen: AuditionsSeenFinder,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,

    private readonly magistrats: MagistratService,

    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
  ) {}

  async find(query: { role: RoleEnum; sessionId: string }): Promise<SessionAudition[]> {
    const session = await this.db.tx.session.findFirst({
      select: {
        archivedAt: true,
        formation: true,
        propositions: {
          select: {
            currentPoste: true,
            detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
            detectedMagistratId: true,
            grade: true,
            id: true,
            name: true,
            outcome: true,
            targetedGrade: true,
            targetedPoste: true,
          },
        },
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });
    if (!session || !canReadSession(session, query)) throw new NotFoundException();

    const now = this.clock.now();
    const propositions = new Map(session.propositions.map((proposition) => [proposition.id, proposition]));

    const seen = await this.auditionsSeen.findPropositions({
      propositionIds: [...propositions.keys()],
      role: query.role,
    });
    const proposedPropositions = session.propositions.flatMap((proposition) => {
      const seenAudition = seen.get(proposition.id);
      assert.ok(seenAudition, `no audition seen for the proposition ${proposition.id}`);
      const { auditionDate, auditionRequired, auditionTime } = seenAudition;
      const audition = auditionDate && auditionTime ? { date: auditionDate, time: auditionTime } : null;
      const listed = audition
        ? !isPastAudition(audition, now)
        : auditionRequired && canScheduleAudition(proposition, { isArchived: !!session.archivedAt });

      return listed ? [{ ...proposition, audition }] : [];
    });

    const observantSchedules = await this.auditionsSeen.findObservants(query);
    const upcomingObservants = [...observantSchedules].filter(
      ([, audition]) => !isPastAudition(audition, now),
    );
    const observations = await this.observations.internalFindObservantObservations({
      magistratIds: upcomingObservants.map(([magistratId]) => magistratId),
      sessionId: query.sessionId,
    });
    const observantAuditions = upcomingObservants.map(([magistratId, audition]) => ({
      audition,
      magistratId,
      observations: observations.get(magistratId) ?? [],
    }));

    const rapporteurs = await this.findRapporteurs(query);
    // only the secretariat reaches the magistrats to schedule their audition
    const contactOf = (
      profile:
        | { email: string | null; phoneNumber: { label: string | null; number: string } | null }
        | undefined,
    ) =>
      profile && isSecretariat(query.role)
        ? { email: profile.email, phoneNumber: profile.phoneNumber }
        : null;
    const profiles = await this.magistrats.internalFindMagistratProfiles({
      magistratIds: [
        ...proposedPropositions.flatMap(({ detectedMagistratId }) => detectedMagistratId ?? []),
        ...observantAuditions.map(({ magistratId }) => magistratId),
      ],
    });
    const propositionLabel = (propositionId: string) => {
      const proposition = propositions.get(propositionId);
      return [proposition?.targetedGrade, proposition?.targetedPoste].filter(Boolean).join(' - ');
    };

    const proposed = proposedPropositions.map((proposition): SessionAudition => {
      const profile = proposition.detectedMagistratId
        ? profiles.get(proposition.detectedMagistratId)
        : undefined;
      return {
        audition: proposition.audition,
        contact: contactOf(profile),
        id: `PROPOSED-${proposition.id}`,
        magistrat: {
          currentPoste:
            profile?.currentPoste ??
            ([proposition.grade, proposition.currentPoste].filter(Boolean).join(' - ') || null),
          id: proposition.detectedMagistratId,
          name: proposedMagistratName(proposition),
        },
        propositions: [
          { label: propositionLabel(proposition.id), observationId: null, propositionId: proposition.id },
        ],
        rapporteurs: rapporteurs.get(proposition.id) ?? [],
        role: 'PROPOSED',
      };
    });

    const observants = observantAuditions.flatMap((observant): SessionAudition[] => {
      const profile = profiles.get(observant.magistratId);
      if (!profile) return [];

      const observedRapporteurs = observant.observations.flatMap(
        ({ propositionId }) => rapporteurs.get(propositionId) ?? [],
      );
      return [
        {
          audition: observant.audition,
          contact: contactOf(profile),
          id: `OBSERVANT-${observant.magistratId}`,
          magistrat: {
            currentPoste: profile.currentPoste,
            id: observant.magistratId,
            name: profile.name,
          },
          propositions: observant.observations.map(({ observationId, propositionId }) => ({
            label: propositionLabel(propositionId),
            observationId,
            propositionId,
          })),
          rapporteurs: [
            ...new Map(observedRapporteurs.map((rapporteur) => [rapporteur.id, rapporteur])).values(),
          ],
          role: 'OBSERVANT',
        },
      ];
    });

    return [...proposed, ...observants];
  }

  // the secretariat works on the last version of the affectations, published or not
  private async findRapporteurs(query: {
    role: RoleEnum;
    sessionId: string;
  }): Promise<Map<string, Rapporteur[]>> {
    const version = isSecretariat(query.role)
      ? await this.versions.last(query)
      : await this.versions.lastPublished(query);
    if (version.isNone()) return new Map();

    const affectations = await this.db.tx.propositionToRapporteur.findMany({
      select: {
        propositionId: true,
        user: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.PropositionToRapporteurSelect,
      where: { versionId: version.id },
    });

    const rapporteurs = new Map<string, Rapporteur[]>();
    for (const { propositionId, user } of affectations) {
      rapporteurs.set(propositionId, [...(rapporteurs.get(propositionId) ?? []), user]);
    }
    return rapporteurs;
  }
}
