import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { currentPosteIdOf } from '../../../shared/current-poste';
import type { CandidatureMagistratPoste } from '../candidature-magistrat';

@Injectable()
export class MagistratCurrentPosteFinder {
  constructor(private readonly db: Db) {}

  /** keyed by the current position id as LOLFI sends it and read in one query for a whole page */
  async among(
    currentPosteIds: readonly (string | null)[],
  ): Promise<ReadonlyMap<string, CandidatureMagistratPoste>> {
    const sentIds = currentPosteIds.filter((id) => id !== null);
    const ids = sentIds.map(currentPosteIdOf).filter(Number.isFinite);
    const postes =
      ids.length === 0
        ? []
        : await this.db.tx.poste.findMany({
            select: {
              fonction: { select: { id: true, label: true } },
              id: true,
              juridiction: { select: { codejur: true, libelle: true } },
            } satisfies Prisma.PosteSelect,
            where: { id: { in: ids } },
          });
    const positionsById = new Map(postes.map((poste) => [poste.id, poste]));

    return new Map(
      sentIds.flatMap((sentId) => {
        const poste = positionsById.get(currentPosteIdOf(sentId));
        return poste
          ? [
              [
                sentId,
                {
                  fonction: poste.fonction,
                  juridiction: { id: poste.juridiction.codejur, label: poste.juridiction.libelle },
                },
              ] as const,
            ]
          : [];
      }),
    );
  }
}
