import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';

export type NominationFileProgress = {
  /** a rapporteur in any version of the affectations, published or not */
  hasAnyRapporteur: boolean;
  hasOutcome: boolean;
  /** a rapporteur in the given version of the affectations */
  isAffected: boolean;
};

@Injectable()
export class NominationFilesProgressFinder {
  constructor(private readonly db: Db) {}

  async find(query: {
    affectationVersionId: string;
    nominationFileIds: readonly string[];
  }): Promise<Map<string, NominationFileProgress>> {
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: {
        id: true,
        outcome: true,
        rapporteurIds: { select: { versionId: true } },
      } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] } },
    });

    return new Map(
      files.map(({ id, outcome, rapporteurIds }) => [
        id,
        {
          hasAnyRapporteur: rapporteurIds.length > 0,
          hasOutcome: outcome !== null,
          isAffected: rapporteurIds.some(({ versionId }) => versionId === query.affectationVersionId),
        },
      ]),
    );
  }
}
