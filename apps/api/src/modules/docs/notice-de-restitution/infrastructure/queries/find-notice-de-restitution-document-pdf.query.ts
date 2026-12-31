import { Injectable, NotFoundException } from '@nestjs/common';
import { formatDate } from 'date-fns';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { FILE_MIME_TYPES, Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';

import { FindNoticeDeRestitutionDocumentQuery } from './find-notice-de-restitution-document.query';

@Injectable()
export class FindNoticeDeRestitutionDocumentPdfQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
    private readonly findNoticeDeRestitutionDocumentQuery: FindNoticeDeRestitutionDocumentQuery,
    private readonly pdfRenderer: PdfRenderer,
  ) {}

  async render(query: { id: string }): Promise<{ html: string; pdf: { id: string; path: string[] } }> {
    const noticeDeRestitution = await this.findNoticeDeRestitution(query.id);
    const html = await this.findNoticeDeRestitutionDocumentQuery.handle({ id: query.id });
    return { html, pdf: await this.store(noticeDeRestitution, html) };
  }

  async renew(query: { id: string }): Promise<void> {
    const { pdf: previous } = await this.findNoticeDeRestitution(query.id);
    const { pdf } = await this.render(query);

    await this.db.tx.noticeDeRestitution.update({
      data: { pdfId: pdf.id },
      where: { id: query.id },
    });

    if (previous) this.files.delete([previous]);
  }

  private async findNoticeDeRestitution(id: string) {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        date: true,
        ordresDuJour: {
          select: { ordreDuJour: { select: { formation: true } } },
          take: 1,
        },
        pdf: { select: { id: true, name: true, path: true } },
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id },
    });

    if (!noticeDeRestitution || !noticeDeRestitution.ordresDuJour.length) throw new NotFoundException();
    return noticeDeRestitution;
  }

  private async store(
    noticeDeRestitution: { date: Date; ordresDuJour: { ordreDuJour: { formation: string } }[] },
    html: string,
  ): Promise<{ id: string; path: string[] }> {
    const formation = assertIsDefined(noticeDeRestitution.ordresDuJour[0]).ordreDuJour.formation;
    const buffer = await this.pdfRenderer.render(html);

    const noticeDate = DateOnly.fromUtcDate(noticeDeRestitution.date).toLocalStartOfDay();
    const name = `Notice de restitution - ${formation === 'SIEGE' ? 'Siège' : 'Parquet'} - ${formatDate(noticeDate, 'dd-MM-yyyy')}.pdf`;
    const fileId = makeId('FileId');
    const path = `docs/${fileId}.pdf`;

    const [pdfFileId] = await this.files.create([
      {
        buffer,
        meta: { id: fileId },
        mimeType: FILE_MIME_TYPES.pdf,
        name,
        path,
      },
    ]);

    return { id: assertIsDefined(pdfFileId), path: path.split('/') };
  }
}
