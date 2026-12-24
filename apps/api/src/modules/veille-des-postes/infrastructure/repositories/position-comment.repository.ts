import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  hasCommentLapsed,
  PositionComment,
  PositionCommentErased,
  PositionCommentWritten,
} from '../../domain/position-comment';
import { CommentedPositionFinder } from '../finders/commented-position.finder';
import { DeclaredVacancyFinder } from '../finders/declared-vacancy.finder';

@Injectable()
export class PositionCommentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly commentedPositions: CommentedPositionFinder,
    private readonly db: Db,
    private readonly declaredVacancies: DeclaredVacancyFinder,
  ) {}

  /**
   * every comment that has lapsed: only once a whole import succeeded, since a failed one may have moved magistrats
   * by mistake
   */
  @Transactional(Propagation.Mandatory)
  async deleteLapsed(): Promise<number> {
    return this.deleteLapsedAmong({});
  }

  /** the comment on one magistrat, which the withdrawal of their vacancy may have made lapse */
  @Transactional(Propagation.Mandatory)
  async deleteLapsedOfHolder({
    magistratId,
    positionId,
  }: {
    magistratId: string;
    positionId: number;
  }): Promise<void> {
    await this.deleteLapsedAmong({ magistratId, positionId });
  }

  private async deleteLapsedAmong(where: Prisma.PositionCommentWhereInput): Promise<number> {
    const comments = await this.db.tx.positionComment.findMany({
      select: {
        magistrat: { select: { currentPositionId: true, status: true } },
        magistratId: true,
        positionId: true,
      } satisfies Prisma.PositionCommentSelect,
      where,
    });
    if (comments.length === 0) return 0;

    const vacancies = await this.declaredVacancies.all();
    const lapsed = comments.filter((comment) => hasCommentLapsed(comment, vacancies));
    if (lapsed.length === 0) return 0;

    await this.db.tx.positionComment.deleteMany({
      where: { OR: lapsed.map(({ magistratId, positionId }) => ({ magistratId, positionId })) },
    });

    return lapsed.length;
  }

  @Transactional(Propagation.Mandatory)
  async findOfCourt(query: { courtId: string }): Promise<PositionComment> {
    return PositionComment.of(await this.commentedPositions.ofCourt(query));
  }

  @Transactional(Propagation.Mandatory)
  async findOfHolder(query: { magistratId: string; positionId: number }): Promise<PositionComment> {
    return PositionComment.of(await this.commentedPositions.ofHolder(query));
  }

  @Transactional(Propagation.Mandatory)
  async persist(comment: PositionComment): Promise<void> {
    for (const message of comment.messages) {
      if (message instanceof PositionCommentErased) await this.persistErased(message);
      else if (message instanceof PositionCommentWritten) await this.persistWritten(message);
      else assertNever(message);
    }
  }

  private async persistErased({ position }: PositionCommentErased) {
    if ('courtId' in position) {
      await this.db.tx.courtComment.deleteMany({ where: { courtId: position.courtId } });
    } else {
      await this.db.tx.positionComment.deleteMany({ where: position });
    }
  }

  private async persistWritten(message: PositionCommentWritten) {
    const written = { authorId: message.authorId, comment: message.comment, updatedAt: this.clock.now() };
    const { position } = message;

    if ('courtId' in position) {
      await this.db.tx.courtComment.upsert({
        create: { ...written, courtId: position.courtId },
        update: written,
        where: { courtId: position.courtId },
      });
    } else {
      await this.db.tx.positionComment.upsert({
        create: { ...written, ...position },
        update: written,
        where: { primaryKey: position },
      });
    }
  }
}
