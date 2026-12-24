import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { COMMENT_MAX_LENGTH } from '../../../../utils/comment';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import type { CommentedPosition } from '../../domain/position-comment';
import { readsAuthorship, type VeilleReader } from '../../domain/veille-reader';
import { CommentedPositionFinder } from '../finders/commented-position.finder';

const COMMENT_SELECT = {
  author: { select: { firstName: true, id: true, lastName: true } },
  comment: true,
  updatedAt: true,
} satisfies Prisma.CourtCommentSelect & Prisma.PositionCommentSelect;

@Injectable()
export class FindPositionCommentQuery {
  constructor(
    private readonly commentedPositions: CommentedPositionFinder,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: CommentedPosition & { reader: VeilleReader }): Promise<FoundPositionCommentDto> {
    const position =
      'courtId' in query
        ? await this.commentedPositions.ofCourt(query)
        : await this.commentedPositions.ofHolder(query);

    const comment =
      'courtId' in position
        ? await this.db.tx.courtComment.findUnique({
            select: COMMENT_SELECT satisfies Prisma.CourtCommentSelect,
            where: { courtId: position.courtId },
          })
        : await this.db.tx.positionComment.findUnique({
            select: COMMENT_SELECT satisfies Prisma.PositionCommentSelect,
            where: { primaryKey: position },
          });

    return {
      comment: comment?.comment ?? null,
      lastChange:
        comment && readsAuthorship(query.reader)
          ? { at: comment.updatedAt.toISOString(), by: writerOf(comment.author) }
          : null,
      maxLength: COMMENT_MAX_LENGTH,
    };
  }
}

export class FoundPositionCommentDto extends createZodDto(
  z.object({
    comment: z.string().nullable(),
    /** null without a comment or for a member */
    lastChange: lastChangeSchema.nullable(),
    maxLength: z.number().int(),
  }),
) {}
