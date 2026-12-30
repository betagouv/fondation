import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DocsService } from '../../../../docs/docs.service';
import { Db } from '../../../../framework/database';
import {
  NominationFileOutcome,
  type NominationFileOutcomeEnum,
} from '../../../../shared/nomination-file-outcome.enum';

/** a dossier is restitué once a validated procès-verbal acts it and it still holds a final outcome */
@Injectable()
export class RestitueFilesFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
  ) {}

  @Transactional()
  async find(query: { nominationFileIds: ReadonlySet<string> }): Promise<Set<string>> {
    if (query.nominationFileIds.size === 0) return new Set();
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: { id: true, outcome: true } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] } },
    });
    return this.restitueAmong(files);
  }

  /** sessions with every dossier restitué are left out */
  @Transactional()
  async remainingFilesCountBySession(query: { sessionIds: readonly string[] }): Promise<Map<string, number>> {
    if (query.sessionIds.length === 0) return new Map();
    assertPgParams(query.sessionIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: { id: true, outcome: true, sessionId: true } satisfies Prisma.DossierDeNominationSelect,
      where: { sessionId: { in: [...query.sessionIds] } },
    });
    const restitueFileIds = await this.restitueAmong(files);

    const remaining = new Map<string, number>();
    for (const file of files) {
      if (restitueFileIds.has(file.id)) continue;
      remaining.set(file.sessionId, (remaining.get(file.sessionId) ?? 0) + 1);
    }
    return remaining;
  }

  private async restitueAmong(
    files: readonly { id: string; outcome: NominationFileOutcomeEnum | null }[],
  ): Promise<Set<string>> {
    const finalFileIds = new Set(
      files.filter(({ outcome }) => NominationFileOutcome.isFinal(outcome)).map(({ id }) => id),
    );
    if (finalFileIds.size === 0) return new Set();

    return this.docs.internalFindPropositionsInProcesVerbal({ propositionIds: finalFileIds });
  }
}
