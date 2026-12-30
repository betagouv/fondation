import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { PosteComment, PosteCommentErased, PosteCommentWritten } from '../../domain/poste-comment';
import { hasLapsed } from '../../domain/vacance-poste';
import { CommentedPosteFinder } from '../finders/commented-poste.finder';

@Injectable()
export class PosteCommentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly commentedPostes: CommentedPosteFinder,
    private readonly db: Db,
  ) {}

  @Transactional(Propagation.Mandatory)
  async deleteLapsed(): Promise<number> {
    const comments = await this.db.tx.posteComment.findMany({
      select: {
        magistrat: { select: { currentPosteId: true, status: true } },
        magistratId: true,
        posteId: true,
      } satisfies Prisma.PosteCommentSelect,
    });

    const lapsed = comments.filter((comment) => hasLapsed(comment, comment.magistrat));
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

  /** the comment of the poste the magistrat holds today */
  @Transactional(Propagation.Mandatory)
  async findOfMagistrat(query: { magistratId: string }): Promise<PosteComment> {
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
