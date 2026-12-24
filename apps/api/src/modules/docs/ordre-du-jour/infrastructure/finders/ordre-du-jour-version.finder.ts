import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { type DraftChanges } from '../../../shared/domain/draft-changes-by';
import { draftChanges } from '../../../shared/infrastructure/draft-changes-by';

@Injectable()
export class OrdreDuJourVersionFinder {
  constructor(private readonly db: Db) {}

  /** the version every reader sees, null while the ordre du jour has never been validated */
  @Transactional()
  async published(query: { ordreDuJourId: string }): Promise<string | null> {
    const version = await this.db.tx.ordreDuJourVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: query.ordreDuJourId, status: 'VALIDATED' },
    });

    return version?.id ?? null;
  }

  /**
   * the version every edition writes into: the draft when one is open, the validated version
   * otherwise, which the first edition then forks a draft from.
   */
  @Transactional()
  async latest(query: { ordreDuJourId: string }): Promise<string> {
    const version = await this.db.tx.ordreDuJourVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: query.ordreDuJourId },
    });

    if (!version) throw new NotFoundException();

    return version.id;
  }

  @Transactional()
  async draftChanges(query: { ordreDuJourId: string }): Promise<DraftChanges> {
    const draft = await this.db.tx.ordreDuJourVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        createdBy: true,
        status: true,
        systemUpdatedAt: true,
        systemUpdates: { select: { cause: true } },
        updatedBy: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: query.ordreDuJourId, status: 'DRAFT' },
    });

    return draftChanges(draft);
  }
}
