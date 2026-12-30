import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { canUpdateProposition, propositionLock } from '../../../../shared/policies/proposition.policies';
import { PropositionAttachmentTypeEnum } from '../../../../shared/proposition-attachment-type.enum';
import type { RoleEnum } from '../../../../shared/role.enum';
import { PropositionsRestitueesFinder } from '../finders/propositions-restituees.finder';
import { NominationSessionFinder } from '../finders/transparence-session.finder';

@Injectable()
export class ListPropositionAttachmentsQuery {
  constructor(
    private readonly db: Db,
    private readonly propositionsRestituees: PropositionsRestitueesFinder,
    private readonly sessions: NominationSessionFinder,
  ) {}

  @Transactional()
  async handle(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListedPropositionAttachmentDto> {
    const session = await this.sessions.getVisible(query);
    const proposition = await this.db.tx.proposition.findUnique({
      select: {
        attachments: {
          orderBy: { createdAt: 'desc' },
          select: {
            createdAt: true,
            file: {
              select: {
                createdBy: { select: { firstName: true, id: true, lastName: true } },
                id: true,
                name: true,
                sizeInBytes: true,
              },
            },
            type: true,
          },
        },
      } satisfies Prisma.PropositionSelect,
      where: { id: query.propositionId, sessionId: query.sessionId },
    });

    if (!proposition) throw new NotFoundException();

    const propositionRestitueeIds = await this.propositionsRestituees.find({
      propositionIds: new Set([query.propositionId]),
    });
    const lockedReason = propositionLock(
      { isRestitue: propositionRestitueeIds.has(query.propositionId) },
      session,
    );
    return {
      canManageAttachments: canUpdateProposition({ lockedReason }, query),
      items: proposition.attachments.map(({ createdAt, file, type }) => ({
        id: file.id,
        name: file.name,
        size: file.sizeInBytes,
        type,
        addedAt: createdAt.toISOString(),
        addedBy: writerOf(file.createdBy),
      })),
    };
  }
}

export class ListedPropositionAttachmentDto extends createZodDto(
  z.object({
    canManageAttachments: z
      .boolean()
      .describe(
        'adding, renaming or detaching the files: a locked proposition takes none, unlike its synthèse',
      ),
    items: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        size: z.number().int().nullable(),
        type: z.enum(PropositionAttachmentTypeEnum),
        addedAt: z.iso.datetime(),
        addedBy: writerSchema,
      }),
    ),
  }),
) {}
