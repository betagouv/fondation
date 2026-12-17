import { Transactional } from '@nestjs-cls/transactional';
import { ForbiddenException, forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { ObservableNominationFile } from '../../domain/observation';

export type ObservedProposition = {
  dateReception: Date;
  magistratId: string;
  nominationFileId: string;
  number: number | null;
  observationId: string;
  proposedMagistratName: string;
  proposedPosition: string | null;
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
  async findObservableNominationFiles(query: {
    magistratId: string;
    nominationFileIds: ReadonlySet<string>;
    sessionId: string;
  }): Promise<readonly [ObservableNominationFile, ...ObservableNominationFile[]] | null> {
    const ids = [...query.nominationFileIds];
    const inSession = await this.sessions.internalFindSessionNominationFileIds({
      ids,
      sessionId: query.sessionId,
    });
    if (inSession.size !== ids.length) return null;

    // same rule as ObservationRepository.findById: an archived session is read-only
    const state = await this.sessions.internalFindSessionState({ sessionId: query.sessionId });
    if (state !== 'OPEN') throw new ForbiddenException();

    const observations = await this.db.tx.observation.findMany({
      select: { magistratId: true, nominationFileId: true } satisfies Prisma.ObservationSelect,
      where: { magistratId: query.magistratId, nominationFileId: { in: ids } },
    });
    const byNominationFile = Map.groupBy(observations, ({ nominationFileId }) => nominationFileId);

    const [first, ...others] = ids.map((id) => ({ id, observations: byNominationFile.get(id) ?? [] }));
    return first ? [first, ...others] : null;
  }

  /** the propositions of the session that hold observations, whatever their observant */
  async findObservedNominationFiles(query: { sessionId: string }): Promise<ObservableNominationFile[]> {
    const observations = await this.db.tx.observation.findMany({
      select: { magistratId: true, nominationFileId: true } satisfies Prisma.ObservationSelect,
      where: { sessionId: query.sessionId },
    });
    const byNominationFile = Map.groupBy(observations, ({ nominationFileId }) => nominationFileId);

    return [...byNominationFile].map(([id, observations]) => ({ id, observations }));
  }

  /** by observant, the most recent reception first: a batch receives all its observations the same day, so the file number breaks the tie */
  @Transactional()
  async findObservedPropositions(query: {
    magistratIds: readonly string[];
    sessionId: string;
  }): Promise<Map<string, ObservedProposition[]>> {
    const observations = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        nominationFileId: true,
      } satisfies Prisma.ObservationSelect,
      where: { magistratId: { in: [...query.magistratIds] }, sessionId: query.sessionId },
    });
    if (observations.length === 0) return new Map();

    const nominationFileIds = [...new Set(observations.map(({ nominationFileId }) => nominationFileId))];
    const files = await this.sessions.internalFindNominationFilesByIds({ nominationFileIds });
    const sortedFileIds = await this.sessions.internalSortNominationFiles({ nominationFileIds });
    const rankOf = new Map(sortedFileIds.map((id, index) => [id, index]));

    const propositions = observations
      .flatMap((observation) => {
        const file = files.get(observation.nominationFileId);
        if (!file) return [];

        return [
          {
            dateReception: observation.dateReception,
            magistratId: observation.magistratId,
            nominationFileId: observation.nominationFileId,
            number: file.number,
            observationId: observation.id,
            proposedMagistratName: file.name,
            proposedPosition: file.targetedPosition,
          },
        ];
      })
      .sort(
        (a, b) =>
          b.dateReception.getTime() - a.dateReception.getTime() ||
          (rankOf.get(a.nominationFileId) ?? 0) - (rankOf.get(b.nominationFileId) ?? 0),
      );

    return Map.groupBy(propositions, ({ magistratId }) => magistratId);
  }

  @Transactional()
  async findExistingFiles(query: {
    files: readonly {
      observationId: string;
      magistratId: string;
      fileId: string;
    }[];
  }): Promise<{ items: { observationId: string; fileId: string }[] }> {
    const items = await this.db.tx.observationFile.findMany({
      select: { fileId: true, observationId: true } satisfies Prisma.ObservationFileSelect,
      where: {
        OR: query.files.map(({ magistratId, observationId, fileId }) => ({
          fileId,
          observation: { magistratId },
          observationId,
        })),
      },
    });
    return { items };
  }
}
