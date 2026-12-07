import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';

@Injectable()
export class OpenCallForApplicationsAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  @Transactional()
  async handle(query: { callId: string; fileId: string }): Promise<OpenedCallForApplicationsAttachmentDto> {
    const attachment = await this.db.tx.callForApplicationsAttachment.findUnique({
      select: {
        file: { select: { id: true, name: true } },
      } satisfies Prisma.CallForApplicationsAttachmentSelect,
      where: { primaryKey: { callId: query.callId, fileId: query.fileId } },
    });
    if (!attachment) throw new NotFoundException();

    const { [attachment.file.id]: url } = await this.files.getPublicUrls([attachment.file.id]);
    if (!url) throw new NotFoundException();

    return { id: attachment.file.id, name: attachment.file.name, url: url.toString() };
  }
}

export class OpenedCallForApplicationsAttachmentDto extends createZodDto(
  z.object({ id: z.uuid(), name: z.string(), url: z.url() }),
) {}
