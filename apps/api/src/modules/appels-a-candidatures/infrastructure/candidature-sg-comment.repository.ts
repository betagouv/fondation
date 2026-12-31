import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import {
  CandidatureSgComment,
  CandidatureSgCommentErased,
  CandidatureSgCommentWritten,
} from '../domain/candidature-sg-comment';

@Injectable()
export class CandidatureSgCommentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional(Propagation.Mandatory)
  async find(query: { appelId: string; candidatureId: string }): Promise<CandidatureSgComment> {
    const candidature = await this.db.tx.candidature.findUnique({
      select: { id: true } satisfies Prisma.CandidatureSelect,
      where: { appelId: query.appelId, id: query.candidatureId },
    });
    if (!candidature) throw new NotFoundException();

    return CandidatureSgComment.of(candidature.id);
  }

  @Transactional(Propagation.Mandatory)
  async persist(comment: CandidatureSgComment): Promise<void> {
    for (const message of comment.messages) {
      if (message instanceof CandidatureSgCommentErased) await this.persistErased(message);
      else if (message instanceof CandidatureSgCommentWritten) await this.persistWritten(message);
      else assertNever(message);
    }
  }

  private async persistErased({ candidatureId }: CandidatureSgCommentErased) {
    await this.db.tx.candidatureSgComment.deleteMany({ where: { candidatureId } });
  }

  private async persistWritten({ authorId, candidatureId, comment }: CandidatureSgCommentWritten) {
    const written = { authorId, comment, updatedAt: this.clock.now() };
    await this.db.tx.candidatureSgComment.upsert({
      create: { ...written, candidatureId },
      update: written,
      where: { candidatureId },
    });
  }
}
