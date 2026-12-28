import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { findNominationFileJuridictionsRawQuery } from '../../../../../generated/prisma/sql';
import { Db } from '../../../../framework/database';

export type NominationFileJuridiction = { id: string; label: string | null };

export type NominationFileJuridictions = {
  current: NominationFileJuridiction | null;
  targeted: NominationFileJuridiction | null;
};

@Injectable()
export class NominationFileJuridictionsFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(predicate: {
    nominationFileIds: readonly string[];
  }): Promise<Map<string, NominationFileJuridictions>> {
    if (predicate.nominationFileIds.length === 0) return new Map();

    const rows = await this.db.tx.$queryRawTyped(
      findNominationFileJuridictionsRawQuery(predicate.nominationFileIds as string[]),
    );

    return new Map(
      rows.map((row) => [
        row.id,
        {
          current: row.currentJuridictionId
            ? { id: row.currentJuridictionId, label: row.currentJuridictionLabel }
            : null,
          targeted: row.targetedJuridictionId
            ? { id: row.targetedJuridictionId, label: row.targetedJuridictionLabel }
            : null,
        },
      ]),
    );
  }
}
