import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';

@Injectable()
export class OpenAppelACandidaturesAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  @Transactional()
  async handle(query: { appelId: string; fileId: string }): Promise<OpenedAppelACandidaturesAttachmentDto> {
    const attachment = await this.db.tx.appelACandidaturesAttachment.findUnique({
      select: {
        file: { select: { id: true, name: true } },
      } satisfies Prisma.AppelACandidaturesAttachmentSelect,
      where: { primaryKey: { appelId: query.appelId, fileId: query.fileId } },
    });
    if (!attachment) throw new NotFoundException();

    const { [attachment.file.id]: url } = await this.files.getPublicUrls([attachment.file.id]);
    if (!url) throw new NotFoundException();

    return { id: attachment.file.id, name: attachment.file.name, url: url.toString() };
  }
}

export class OpenedAppelACandidaturesAttachmentDto extends createZodDto(
  z.object({ id: z.uuid(), name: z.string(), url: z.url() }),
) {}
