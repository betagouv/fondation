import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { COMMENT_MAX_LENGTH } from '../../../../utils/comment';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { readsAuthorship, type VeilleReader } from '../../domain/veille-reader';
import { CommentedPositionFinder } from '../finders/commented-position.finder';

const COMMENT_SELECT = {
  author: { select: { firstName: true, id: true, lastName: true } },
  comment: true,
  updatedAt: true,
} satisfies Prisma.JuridictionCommentSelect & Prisma.PositionCommentSelect;

@Injectable()
export class FindPositionCommentQuery {
  constructor(
    private readonly commentedPositions: CommentedPositionFinder,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(
    query: ({ juridictionId: string } | { magistratId: string }) & { reader: VeilleReader },
  ): Promise<FoundPositionCommentDto> {
    const position =
      'juridictionId' in query
        ? await this.commentedPositions.ofJuridiction(query)
        : await this.commentedPositions.ofHolder(query);

    const comment =
      'juridictionId' in position
        ? await this.db.tx.juridictionComment.findUnique({
            select: COMMENT_SELECT satisfies Prisma.JuridictionCommentSelect,
            where: { juridictionId: position.juridictionId },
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
    /** null without a comment or for a membre */
    lastChange: lastChangeSchema.nullable(),
    maxLength: z.number().int(),
  }),
) {}
