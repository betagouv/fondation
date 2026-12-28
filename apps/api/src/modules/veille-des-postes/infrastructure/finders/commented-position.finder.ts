import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { isOpenJuridictionHeadedByCsm } from '../../../shared/juridiction';
import { isHeadOfJuridiction } from '../../domain/position-alert';
import type { CommentedPosition } from '../../domain/position-comment';

import { HeldPositionFinder } from './held-position.finder';

@Injectable()
export class CommentedPositionFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly heldPositions: HeldPositionFinder,
  ) {}

  async ofJuridiction({ juridictionId }: { juridictionId: string }): Promise<CommentedPosition> {
    const juridiction = await this.db.tx.juridiction.findUnique({
      select: { dateSuppression: true, typeJur: true } satisfies Prisma.JuridictionSelect,
      where: { codejur: juridictionId },
    });
    if (!juridiction || !isOpenJuridictionHeadedByCsm(juridiction, this.clock.now())) {
      throw new NotFoundException();
    }

    return { juridictionId };
  }

  async ofHolder({ magistratId }: { magistratId: string }): Promise<CommentedPosition> {
    const { juridictionId, positionId, watched } = await this.heldPositions.byHolder({ magistratId });

    return isHeadOfJuridiction(watched) ? { juridictionId } : { magistratId, positionId };
  }
}
