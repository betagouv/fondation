import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { currentPositionIdOf } from '../../../shared/current-position';
import type { ApplicationMagistratPosition } from '../application-magistrat';

@Injectable()
export class MagistratCurrentPositionFinder {
  constructor(private readonly db: Db) {}

  /** keyed by the current position id as LOLFI sends it and read in one query for a whole page */
  async among(
    currentPositionIds: readonly (string | null)[],
  ): Promise<ReadonlyMap<string, ApplicationMagistratPosition>> {
    const sentIds = currentPositionIds.filter((id) => id !== null);
    const ids = sentIds.map(currentPositionIdOf).filter(Number.isFinite);
    const positions =
      ids.length === 0
        ? []
        : await this.db.tx.position.findMany({
            select: {
              function: { select: { id: true, label: true } },
              id: true,
              jurisdiction: { select: { codejur: true, libelle: true } },
            } satisfies Prisma.PositionSelect,
            where: { id: { in: ids } },
          });
    const positionsById = new Map(positions.map((position) => [position.id, position]));

    return new Map(
      sentIds.flatMap((sentId) => {
        const position = positionsById.get(currentPositionIdOf(sentId));
        return position
          ? [
              [
                sentId,
                {
                  function: position.function,
                  jurisdiction: { id: position.jurisdiction.codejur, label: position.jurisdiction.libelle },
                },
              ] as const,
            ]
          : [];
      }),
    );
  }
}
