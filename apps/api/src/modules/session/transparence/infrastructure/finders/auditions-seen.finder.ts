import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { type AuditionSchedule, toOptionalAuditionSchedule } from '../../../../../utils/audition-schedule';
import type { DateOnlyJson } from '../../../../../utils/date-only';
import type { TimeOnly } from '../../../../../utils/time-only';
import { Db } from '../../../../framework/database';
import { ObservationService } from '../../../../observation/observation.service';
import {
  type AuditionRequirement,
  auditionRequirementOf,
} from '../../../../shared/policies/auditioned-poste.policy';
import { isSecretariat, type RoleEnum } from '../../../../shared/role.enum';

import { AuditionPublicationFinder } from './audition-publication.finder';

export type SeenAudition = {
  auditionDate: DateOnlyJson | null;
  auditionRequired: boolean;
  auditionRequirement: AuditionRequirement | null;
  auditionTime: TimeOnly | null;
};

// the membres see at once an audition planned or dismissed, its date only once published
@Injectable()
export class AuditionsSeenFinder {
  constructor(
    private readonly db: Db,
    private readonly publications: AuditionPublicationFinder,

    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
  ) {}

  async findProposition(query: { propositionId: string; role: RoleEnum }): Promise<SeenAudition> {
    const auditions = await this.findPropositions({
      propositionIds: [query.propositionId],
      role: query.role,
    });
    const seen = auditions.get(query.propositionId);
    if (!seen) throw new NotFoundException();

    return seen;
  }

  async findPropositions(query: {
    propositionIds: readonly string[];
    role: RoleEnum;
  }): Promise<Map<string, SeenAudition>> {
    const propositions = await this.db.tx.proposition.findMany({
      select: {
        auditionDate: true,
        auditionRequested: true,
        auditionTime: true,
        detectedJuridiction: { select: { typeJur: true } },
        detectedJuridictionId: true,
        detectedTargetedFonctionId: true,
        id: true,
        sessionId: true,
        targetedPoste: true,
      } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });
    const publications = isSecretariat(query.role)
      ? null
      : await this.publications.lastBySession({
          sessionIds: [...new Set(propositions.map(({ sessionId }) => sessionId))],
        });

    return new Map(
      propositions.map((proposition) => {
        const published = publications
          ?.get(proposition.sessionId)
          ?.auditions.propositions.get(proposition.id);
        const audition = !publications
          ? toOptionalAuditionSchedule(proposition.auditionDate, proposition.auditionTime)
          : proposition.auditionRequested === false
            ? null
            : (published?.audition ?? null);

        const requirement = auditionRequirementOf({
          ...proposition,
          detectedJuridictionType: proposition.detectedJuridiction?.typeJur ?? null,
        });

        return [
          proposition.id,
          {
            auditionDate: audition?.date ?? null,
            auditionRequired: requirement !== null,
            // the membres are not told who wanted the audition
            auditionRequirement: publications ? null : requirement,
            auditionTime: audition?.time ?? null,
          },
        ];
      }),
    );
  }

  async findObservants(query: {
    magistratIds?: readonly string[];
    role: RoleEnum;
    sessionId: string;
  }): Promise<Map<string, AuditionSchedule>> {
    if (isSecretariat(query.role)) return this.observations.internalFindObservantAuditions(query);

    const publication = await this.publications.last(query);
    const observants = [...(publication?.auditions.observants ?? [])];
    if (!query.magistratIds) return new Map(observants);

    const magistratIds = new Set(query.magistratIds);
    return new Map(observants.filter(([magistratId]) => magistratIds.has(magistratId)));
  }
}
