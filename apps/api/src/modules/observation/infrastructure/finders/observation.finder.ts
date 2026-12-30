import { Transactional } from '@nestjs-cls/transactional';
import { ForbiddenException, forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { ObservableProposition } from '../../domain/observation';

export type ObservedProposition = {
  dateReception: Date;
  magistratId: string;
  number: number | null;
  observationId: string;
  proposedMagistratName: string;
  proposedPoste: string | null;
  propositionId: string;
};

@Injectable()
export class ObservationFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  /** every proposition must belong to the session, or none is returned */
  @Transactional()
  async findObservablePropositions(query: {
    magistratId: string;
    propositionIds: ReadonlySet<string>;
    sessionId: string;
  }): Promise<readonly [ObservableProposition, ...ObservableProposition[]] | null> {
    const ids = [...query.propositionIds];
    const inSession = await this.sessions.internalFindSessionPropositionIds({
      ids,
      sessionId: query.sessionId,
    });
    if (inSession.size !== ids.length) return null;

    // same rule as ObservationRepository.findById: an archived session is read-only
    const state = await this.sessions.internalFindSessionState({ sessionId: query.sessionId });
    if (state !== 'OPEN') throw new ForbiddenException();

    const observations = await this.db.tx.observation.findMany({
      select: { magistratId: true, propositionId: true } satisfies Prisma.ObservationSelect,
      where: { magistratId: query.magistratId, propositionId: { in: ids } },
    });
    const byProposition = Map.groupBy(observations, ({ propositionId }) => propositionId);

    const [first, ...others] = ids.map((id) => ({ id, observations: byProposition.get(id) ?? [] }));
    return first ? [first, ...others] : null;
  }

  /** the propositions of the session that hold observations, whatever their observant */
  async findSessionObservedPropositions(query: { sessionId: string }): Promise<ObservableProposition[]> {
    const observations = await this.db.tx.observation.findMany({
      select: { magistratId: true, propositionId: true } satisfies Prisma.ObservationSelect,
      where: { sessionId: query.sessionId },
    });
    const byProposition = Map.groupBy(observations, ({ propositionId }) => propositionId);

    return [...byProposition].map(([id, observations]) => ({ id, observations }));
  }

  /** by observant, the most recent reception first: a batch receives all its observations the same day, so the number of the proposition breaks the tie */
  @Transactional()
  async findObservedPropositionsByMagistrat(query: {
    magistratIds: readonly string[];
    sessionId: string;
  }): Promise<Map<string, ObservedProposition[]>> {
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        propositionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { magistratId: { in: [...query.magistratIds] }, sessionId: query.sessionId },
    });
    if (observations.length === 0) return new Map();

    const propositionIds = [...new Set(observations.map(({ propositionId }) => propositionId))];
    const propositionsById = await this.sessions.internalFindPropositionsByIds({ propositionIds });
    const sortedPropositionIds = await this.sessions.internalSortPropositions({ propositionIds });
    const rankOf = new Map(sortedPropositionIds.map((id, index) => [id, index]));

    const observedPropositions = observations
      .flatMap((observation) => {
        const proposition = propositionsById.get(observation.propositionId);
        if (!proposition) return [];

        return [
          {
            dateReception: observation.dateReception,
            magistratId: observation.magistratId,
            number: proposition.number,
            observationId: observation.id,
            proposedMagistratName: proposition.name,
            proposedPoste: proposition.targetedPoste,
            propositionId: observation.propositionId,
          },
        ];
      })
      .sort(
        (a, b) =>
          b.dateReception.getTime() - a.dateReception.getTime() ||
          (rankOf.get(a.propositionId) ?? 0) - (rankOf.get(b.propositionId) ?? 0),
      );

    return Map.groupBy(observedPropositions, ({ magistratId }) => magistratId);
  }

  @Transactional()
  async findExistingAttachments(query: {
    attachments: readonly {
      observationId: string;
      magistratId: string;
      fileId: string;
    }[];
  }): Promise<{ items: { observationId: string; fileId: string }[] }> {
    const items = await this.db.tx.observationAttachment.findMany({
      select: { fileId: true, observationId: true } satisfies Prisma.ObservationAttachmentSelect,
      where: {
        OR: query.attachments.map(({ magistratId, observationId, fileId }) => ({
          fileId,
          observation: { magistratId },
          observationId,
        })),
      },
    });
    return { items };
  }
}
