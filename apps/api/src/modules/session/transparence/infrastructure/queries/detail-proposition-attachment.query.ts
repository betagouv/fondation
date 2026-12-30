import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import type { RoleEnum } from '../../../../shared/role.enum';
import { NominationSessionFinder } from '../finders/transparence-session.finder';

@Injectable()
export class DetailPropositionAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
    private readonly sessions: NominationSessionFinder,
  ) {}

  async handle(query: {
    fileId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<DetailedPropositionAttachmentDto> {
    await this.sessions.getVisible(query);
    const proposition = await this.db.tx.proposition.findUnique({
      where: { id: query.propositionId, sessionId: query.sessionId },
      select: {
        attachments: {
          where: { fileId: query.fileId },
          select: {
            file: {
              select: { id: true, name: true },
            },
          },
        },
      } satisfies Prisma.PropositionSelect,
    });

    const attachment = proposition?.attachments[0]?.file;
    if (!attachment) throw new NotFoundException();

    const { [attachment.id]: url } = await this.files.getPublicUrls([attachment.id]);
    if (!url) throw new NotFoundException();

    return {
      id: attachment.id,
      name: attachment.name,
      url: url.toString(),
    };
  }
}

export class DetailedPropositionAttachmentDto extends createZodDto(
  z.object({ id: z.string(), name: z.string(), url: z.url() }),
) {}
