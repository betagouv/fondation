import { Injectable, NotFoundException } from '@nestjs/common';
import { formatDate } from 'date-fns';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { FILE_MIME_TYPES, Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';

import { FindPresentationPlanDocumentQuery } from './find-presentation-plan-document.query';

@Injectable()
export class FindPresentationPlanDocumentPdfQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
    private readonly findPresentationPlanDocumentQuery: FindPresentationPlanDocumentQuery,
    private readonly pdfRenderer: PdfRenderer,
  ) {}

  async render(query: { id: string }): Promise<{ html: string; pdf: { id: string; path: string[] } }> {
    const plan = await this.findPlan(query.id);
    const html = await this.findPresentationPlanDocumentQuery.handle({ id: query.id });
    return { html, pdf: await this.store(plan, html) };
  }

  async renew(query: { id: string }): Promise<void> {
    const { pdf: previous } = await this.findPlan(query.id);
    const { pdf } = await this.render(query);

    await this.db.tx.justicePresentationPlan.update({
      where: { id: query.id },
      data: { pdfId: pdf.id },
    });

    if (previous) this.files.delete([previous]);
  }

  private async findPlan(id: string) {
    const plan = await this.db.tx.justicePresentationPlan.findUnique({
      where: { id },
      select: {
        date: true,
        pdf: { select: { id: true, name: true, path: true } },
        ordresDuJour: {
          take: 1,
          select: { ordreDuJour: { select: { formation: true } } },
        },
      } satisfies Prisma.JusticePresentationPlanSelect,
    });

    if (!plan || !plan.ordresDuJour.length) throw new NotFoundException();
    return plan;
  }

  private async store(
    plan: { date: Date; ordresDuJour: { ordreDuJour: { formation: string } }[] },
    html: string,
  ): Promise<{ id: string; path: string[] }> {
    const formation = assertIsDefined(plan.ordresDuJour[0]).ordreDuJour.formation;
    const buffer = await this.pdfRenderer.render(html);

    const planDate = DateOnly.fromUtcDate(plan.date).toLocalStartOfDay();
    const name = `Notice de restitution - ${formation === 'SIEGE' ? 'Siège' : 'Parquet'} - ${formatDate(planDate, 'dd-MM-yyyy')}.pdf`;
    const fileId = makeId('FileId');
    const path = `docs/${fileId}.pdf`;

    const [pdfFileId] = await this.files.create([
      {
        name,
        path,
        buffer,
        mimeType: FILE_MIME_TYPES.pdf,
        meta: { id: fileId },
      },
    ]);

    return { id: assertIsDefined(pdfFileId), path: path.split('/') };
  }
}
