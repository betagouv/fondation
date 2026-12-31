import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import type { RoleEnum } from '../../../../shared/role.enum';
import { SessionFinder } from '../finders/session.finder';

@Injectable()
export class ListSessionAttachmentsQuery {
  constructor(
    private readonly db: Db,
    private readonly sessions: SessionFinder,
  ) {}

  async handle(query: { role: RoleEnum; sessionId: string }): Promise<ListedSessionAttachmentDto> {
    await this.sessions.getVisible(query);
    const session = await this.db.tx.session.findUnique({
      select: {
        attachments: {
          orderBy: { file: { createdAt: 'desc' } },
          select: {
            file: {
              select: {
                createdAt: true,
                createdBy: { select: { firstName: true, id: true, lastName: true } },
                id: true,
                name: true,
                sizeInBytes: true,
              },
            },
          },
        },
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });

    if (!session) throw new NotFoundException();
    return {
      items: session.attachments.map(({ file }) => ({
        addedAt: file.createdAt.toISOString(),
        addedBy: writerOf(file.createdBy),
        id: file.id,
        name: file.name,
        size: file.sizeInBytes,
      })),
    };
  }
}

export class ListedSessionAttachmentDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        addedAt: z.iso.datetime(),
        addedBy: writerSchema,
        id: z.string(),
        name: z.string(),
        size: z.number().int().nullable(),
      }),
    ),
  }),
) {}
