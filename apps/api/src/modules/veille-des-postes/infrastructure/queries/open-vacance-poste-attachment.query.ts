import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { HeldPosteFinder } from '../finders/held-poste.finder';

@Injectable()
export class OpenVacancePosteAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
    private readonly heldPostes: HeldPosteFinder,
  ) {}

  @Transactional()
  async handle({
    fileId,
    magistratId,
    posteId,
  }: {
    fileId: string;
    magistratId: string;
    posteId: number;
  }): Promise<OpenedVacancePosteAttachmentDto> {
    await this.heldPostes.byMagistrat({ magistratId, posteId });
    const attachment = await this.db.tx.vacancePosteAttachment.findUnique({
      select: { file: { select: { id: true, name: true } } } satisfies Prisma.VacancePosteAttachmentSelect,
      where: { primaryKey: { fileId, magistratId, posteId } },
    });
    if (!attachment) throw new NotFoundException();

    const { [attachment.file.id]: url } = await this.files.getPublicUrls([attachment.file.id]);
    if (!url) throw new NotFoundException();

    return { id: attachment.file.id, name: attachment.file.name, url: url.toString() };
  }
}

export class OpenedVacancePosteAttachmentDto extends createZodDto(
  z.object({ id: z.string(), name: z.string(), url: z.url() }),
) {}
