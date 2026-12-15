import { Transactional } from '@nestjs-cls/transactional';
import { ForbiddenException, forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';

@Injectable()
export class ObservationFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async findExistingObservation(query: {
    sessionId: string;
    nominationFileId: string;
    magistratId: string;
  }): Promise<{
    id: string;
    observations: readonly { magistratId: string }[];
  } | null> {
    const files = await this.sessions.internalFindNominationFilesByIds({
      nominationFileIds: [query.nominationFileId],
    });
    if (files.get(query.nominationFileId)?.sessionId !== query.sessionId) return null;

    // same rule as ObservationRepository.findById: an archived session is read-only
    const state = await this.sessions.internalFindSessionState({ sessionId: query.sessionId });
    if (state !== 'OPEN') throw new ForbiddenException();

    const observations = await this.db.tx.observation.findMany({
      select: { magistratId: true } satisfies Prisma.ObservationSelect,
      where: { magistratId: query.magistratId, nominationFileId: query.nominationFileId },
    });
    return { id: query.nominationFileId, observations };
  }

  /** every proposition must belong to the session, or none is returned */
  @Transactional()
  async findObservableNominationFiles(query: {
    magistratId: string;
    nominationFileIds: ReadonlySet<string>;
    sessionId: string;
  }): Promise<{ id: string; observations: readonly { magistratId: string }[] }[] | null> {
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

    return ids.map((id) => ({ id, observations: byNominationFile.get(id) ?? [] }));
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
