import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  hasCommentLapsed,
  PosteComment,
  PosteCommentErased,
  PosteCommentWritten,
} from '../../domain/poste-comment';
import { CommentedPosteFinder } from '../finders/commented-poste.finder';
import { DeclaredVacanceFinder } from '../finders/declared-vacance.finder';

@Injectable()
export class PosteCommentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly commentedPostes: CommentedPosteFinder,
    private readonly db: Db,
    private readonly declaredVacances: DeclaredVacanceFinder,
  ) {}

  /**
   * every comment that has lapsed: only once a whole import succeeded, since a failed one may have moved magistrats
   * by mistake
   */
  @Transactional(Propagation.Mandatory)
  async deleteLapsed(): Promise<number> {
    return this.deleteLapsedAmong({});
  }

  /** the comment on one magistrat, which the withdrawal of their vacance may have made lapse */
  @Transactional(Propagation.Mandatory)
  async deleteLapsedOfMagistrat({
    magistratId,
    posteId,
  }: {
    magistratId: string;
    posteId: number;
  }): Promise<void> {
    await this.deleteLapsedAmong({ magistratId, posteId });
  }

  private async deleteLapsedAmong(where: Prisma.PosteCommentWhereInput): Promise<number> {
    const comments = await this.db.tx.posteComment.findMany({
      select: {
        magistrat: { select: { currentPosteId: true, status: true } },
        magistratId: true,
        posteId: true,
      } satisfies Prisma.PosteCommentSelect,
      where,
    });
    if (comments.length === 0) return 0;

    const vacances = await this.declaredVacances.all();
    const lapsed = comments.filter((comment) => hasCommentLapsed(comment, vacances));
    if (lapsed.length === 0) return 0;

    await this.db.tx.posteComment.deleteMany({
      where: { OR: lapsed.map(({ magistratId, posteId }) => ({ magistratId, posteId })) },
    });

    return lapsed.length;
  }

  @Transactional(Propagation.Mandatory)
  async findOfJuridiction(query: { juridictionId: string }): Promise<PosteComment> {
    return PosteComment.of(await this.commentedPostes.ofJuridiction(query));
  }

  @Transactional(Propagation.Mandatory)
  async findOfMagistrat(query: { magistratId: string; posteId: number }): Promise<PosteComment> {
    return PosteComment.of(await this.commentedPostes.ofMagistrat(query));
  }

  @Transactional(Propagation.Mandatory)
  async persist(comment: PosteComment): Promise<void> {
    for (const message of comment.messages) {
      if (message instanceof PosteCommentErased) await this.persistErased(message);
      else if (message instanceof PosteCommentWritten) await this.persistWritten(message);
      else assertNever(message);
    }
  }

  private async persistErased({ poste }: PosteCommentErased) {
    if ('juridictionId' in poste) {
      await this.db.tx.juridictionComment.deleteMany({ where: { juridictionId: poste.juridictionId } });
    } else {
      await this.db.tx.posteComment.deleteMany({ where: poste });
    }
  }

  private async persistWritten(message: PosteCommentWritten) {
    const written = { authorId: message.authorId, comment: message.comment, updatedAt: this.clock.now() };
    const { poste } = message;

    if ('juridictionId' in poste) {
      await this.db.tx.juridictionComment.upsert({
        create: { ...written, juridictionId: poste.juridictionId },
        update: written,
        where: { juridictionId: poste.juridictionId },
      });
    } else {
      await this.db.tx.posteComment.upsert({
        create: { ...written, ...poste },
        update: written,
        where: { primaryKey: poste },
      });
    }
  }
}
