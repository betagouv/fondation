import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { COMMENT_MAX_LENGTH } from '../../../../utils/comment';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import type { CommentedPoste } from '../../domain/poste-comment';
import { readsAuthorship, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { CommentedPosteFinder } from '../finders/commented-poste.finder';

const COMMENT_SELECT = {
  author: { select: { firstName: true, id: true, lastName: true } },
  comment: true,
  updatedAt: true,
} satisfies Prisma.JuridictionCommentSelect & Prisma.PosteCommentSelect;

@Injectable()
export class FindPosteCommentQuery {
  constructor(
    private readonly commentedPostes: CommentedPosteFinder,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: CommentedPoste & { reader: VeilleDesPostesReader }): Promise<FoundPosteCommentDto> {
    const poste =
      'juridictionId' in query
        ? await this.commentedPostes.ofJuridiction(query)
        : await this.commentedPostes.ofMagistrat(query);

    const comment =
      'juridictionId' in poste
        ? await this.db.tx.juridictionComment.findUnique({
            select: COMMENT_SELECT satisfies Prisma.JuridictionCommentSelect,
            where: { juridictionId: poste.juridictionId },
          })
        : await this.db.tx.posteComment.findUnique({
            select: COMMENT_SELECT satisfies Prisma.PosteCommentSelect,
            where: { primaryKey: poste },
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

export class FoundPosteCommentDto extends createZodDto(
  z.object({
    comment: z.string().nullable(),
    /** null without a comment or for a membre */
    lastChange: lastChangeSchema.nullable(),
    maxLength: z.number().int(),
  }),
) {}
