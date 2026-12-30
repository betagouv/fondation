import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { findPropositionJuridictionsRawQuery } from '../../../../../generated/prisma/sql';
import { Db } from '../../../../framework/database';

export type PropositionJuridiction = { id: string; label: string | null };

export type PropositionJuridictions = {
  current: PropositionJuridiction | null;
  targeted: PropositionJuridiction | null;
};

@Injectable()
export class PropositionJuridictionsFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(predicate: {
    propositionIds: readonly string[];
  }): Promise<Map<string, PropositionJuridictions>> {
    if (predicate.propositionIds.length === 0) return new Map();

    const rows = await this.db.tx.$queryRawTyped(
      findPropositionJuridictionsRawQuery(predicate.propositionIds as string[]),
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
