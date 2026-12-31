import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { isOpenJuridictionHeadedByCsm } from '../../../shared/juridiction';
import { isHeadOfJuridiction } from '../../domain/poste-alert';
import type { CommentedPoste } from '../../domain/poste-comment';

import { HeldPosteFinder } from './held-poste.finder';

@Injectable()
export class CommentedPosteFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly heldPostes: HeldPosteFinder,
  ) {}

  async ofJuridiction({ juridictionId }: { juridictionId: string }): Promise<CommentedPoste> {
    const juridiction = await this.db.tx.juridiction.findUnique({
      select: { dateSuppression: true, typeJur: true } satisfies Prisma.JuridictionSelect,
      where: { codejur: juridictionId },
    });
    if (!juridiction || !isOpenJuridictionHeadedByCsm(juridiction, this.clock.now())) {
      throw new NotFoundException();
    }

    return { juridictionId };
  }

  async ofMagistrat({
    magistratId,
    posteId,
  }: {
    magistratId: string;
    posteId: number;
  }): Promise<CommentedPoste> {
    const { juridictionId, watched } = await this.heldPostes.byMagistrat({ magistratId, posteId });

    return isHeadOfJuridiction(watched) ? { juridictionId } : { magistratId, posteId };
  }
}
