import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { MembresService } from '../../../../membres';

/**
 * the membres who excluded the proposed magistrat of each proposition; observants and the other
 * candidates do not count, and a proposition whose magistrat is not identified excludes nobody
 */
@Injectable()
export class MagistratExcludedMembresFinder {
  constructor(
    private readonly db: Db,
    private readonly membres: MembresService,
  ) {}

  @Transactional()
  async findIds(query: { propositionIds: ReadonlySet<string> }): Promise<Map<string, ReadonlySet<string>>> {
    if (query.propositionIds.size === 0) return new Map();
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: { detectedMagistratId: true, id: true } satisfies Prisma.PropositionSelect,
      where: { detectedMagistratId: { not: null }, id: { in: [...query.propositionIds] } },
    });
    const membreIdsByMagistratId = await this.membres.internalFindExcludedMagistrats({
      magistratIds: new Set(
        propositions.map(({ detectedMagistratId }) => detectedMagistratId).filter(isDefined),
      ),
    });

    const membreIdsByPropositionId = new Map<string, ReadonlySet<string>>();
    for (const { detectedMagistratId, id } of propositions) {
      const membreIds = detectedMagistratId && membreIdsByMagistratId.get(detectedMagistratId);
      if (membreIds) membreIdsByPropositionId.set(id, membreIds);
    }
    return membreIdsByPropositionId;
  }
}
