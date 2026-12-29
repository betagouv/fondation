import { Transactional, Propagation } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  HEADED_BY_CSM_JURIDICTION_TYPE_IDS,
  isOpenJuridictionHeadedByCsm,
} from '../../../shared/juridiction';
import { type KnownJuridiction, targetJuridictionTypeOf } from '../../domain/appel-a-candidatures';

@Injectable()
export class KnownJuridictionFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** a removed juridiction stays known so that an appel which already targets it keeps it */
  @Transactional(Propagation.Mandatory)
  async among(juridictionIds: readonly string[]): Promise<ReadonlyMap<string, KnownJuridiction>> {
    const juridictions = await this.db.tx.juridiction.findMany({
      select: { codejur: true, dateSuppression: true, typeJur: true } satisfies Prisma.JuridictionSelect,
      where: {
        codejur: { in: [...juridictionIds] },
        typeJur: { in: [...HEADED_BY_CSM_JURIDICTION_TYPE_IDS] },
      },
    });
    const now = this.clock.now();

    return new Map(
      juridictions.map((juridiction) => [
        juridiction.codejur,
        {
          targetable: isOpenJuridictionHeadedByCsm(juridiction, now),
          type: targetJuridictionTypeOf(juridiction.typeJur),
        },
      ]),
    );
  }
}
