import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { type DraftChanges } from '../../../shared/domain/draft-changes-by';
import { draftChanges } from '../../../shared/infrastructure/draft-changes-by';

@Injectable()
export class ProcesVerbalVersionFinder {
  constructor(private readonly db: Db) {}

  /** the version every reader sees, null while the procès-verbal has never been validated */
  @Transactional()
  async published(query: { procesVerbalId: string }): Promise<string | null> {
    const version = await this.db.tx.procesVerbalVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { id: true } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: query.procesVerbalId, status: 'VALIDATED' },
    });

    return version?.id ?? null;
  }

  /**
   * the version every edition writes into: the draft when one is open, the validated version
   * otherwise, which the first edition then forks a draft from.
   */
  @Transactional()
  async latest(query: { procesVerbalId: string }): Promise<string> {
    const version = await this.db.tx.procesVerbalVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { id: true } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: query.procesVerbalId },
    });

    if (!version) throw new NotFoundException();

    return version.id;
  }

  @Transactional()
  async draftChanges(query: { procesVerbalId: string }): Promise<DraftChanges> {
    const draft = await this.db.tx.procesVerbalVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        createdBy: true,
        status: true,
        systemUpdatedAt: true,
        systemUpdates: { select: { cause: true } },
        updatedBy: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: query.procesVerbalId, status: 'DRAFT' },
    });

    return draftChanges(draft);
  }
}
