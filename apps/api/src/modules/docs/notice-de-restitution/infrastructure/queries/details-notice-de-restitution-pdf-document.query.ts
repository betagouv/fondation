import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';

@Injectable()
export class DetailsNoticeDeRestitutionPdfDocumentQuery {
  constructor(
    private readonly files: Files,
    private readonly db: Db,
  ) {}

  /** handing out the stored pdf is a read: making one is validating, and only the author does that */
  async handle(query: { id: string }): Promise<DetailedNoticeDeRestitutionPdfDocumentDto> {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: { id: true, pdf: { select: { id: true } } } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: query.id },
    });
    if (!noticeDeRestitution?.pdf) throw new NotFoundException();

    const { [noticeDeRestitution.pdf.id]: pdfFileUrl } = await this.files.getPublicUrls([
      noticeDeRestitution.pdf.id,
    ]);
    if (!pdfFileUrl) throw new NotFoundException();

    return { id: noticeDeRestitution.id, url: pdfFileUrl.toString() };
  }
}

export class DetailedNoticeDeRestitutionPdfDocumentDto extends createZodDto(
  z.object({
    id: z.string(),
    url: z.url(),
  }),
) {}
