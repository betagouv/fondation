import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { MembresService } from '../../../../membres';

/**
 * the membres who excluded the proposed magistrat of each file; observants and the other
 * candidates do not count, and a file whose magistrat is not identified excludes nobody
 */
@Injectable()
export class MagistratExcludedMembresFinder {
  constructor(
    private readonly db: Db,
    private readonly membres: MembresService,
  ) {}

  @Transactional()
  async findIds(query: {
    nominationFileIds: ReadonlySet<string>;
  }): Promise<Map<string, ReadonlySet<string>>> {
    if (query.nominationFileIds.size === 0) return new Map();
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: { detectedMagistratId: true, id: true } satisfies Prisma.DossierDeNominationSelect,
      where: { detectedMagistratId: { not: null }, id: { in: [...query.nominationFileIds] } },
    });
    const membreIdsByMagistratId = await this.membres.internalFindExcludedMagistrats({
      magistratIds: new Set(files.map(({ detectedMagistratId }) => detectedMagistratId).filter(isDefined)),
    });

    const membreIdsByFileId = new Map<string, ReadonlySet<string>>();
    for (const { detectedMagistratId, id } of files) {
      const membreIds = detectedMagistratId && membreIdsByMagistratId.get(detectedMagistratId);
      if (membreIds) membreIdsByFileId.set(id, membreIds);
    }
    return membreIdsByFileId;
  }
}
