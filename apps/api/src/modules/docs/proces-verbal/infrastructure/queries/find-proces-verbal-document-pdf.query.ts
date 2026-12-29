import { Injectable, Logger, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { contentDisposition, FILE_MIME_TYPES, Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';
import { docFileName } from '../../../shared/domain/doc-file-name';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { printedPresidentDeSeanceName } from '../recorded-signatories';

import { FindProcesVerbalDocumentQuery } from './find-proces-verbal-document.query';

@Injectable()
export class FindProcesVerbalDocumentPdfQuery {
  private readonly logger = new Logger(FindProcesVerbalDocumentPdfQuery.name);

  constructor(
    private readonly files: Files,
    private readonly db: Db,
    private readonly pdfRenderer: PdfRenderer,
    private readonly findProcesVerbalDocumentQuery: FindProcesVerbalDocumentQuery,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  /** makes sure the version carries its PDF, without opening a stream nobody reads */
  async ensure(query: { id: string }): Promise<void> {
    const versionId = await this.procesVerbalVersionFinder.latest({ procesVerbalId: query.id });
    const version = await this.db.tx.procesVerbalVersion.findUnique({
      where: { id: versionId },
      select: { pdfId: true } satisfies Prisma.ProcesVerbalVersionSelect,
    });

    if (version?.pdfId) return;
    await this.handle({ id: query.id, forceNew: true });
  }

  async handle(query: { id: string; forceNew?: boolean }): Promise<StreamableFile> {
    const versionId = await this.procesVerbalVersionFinder.latest({ procesVerbalId: query.id });
    const procesVerbal = await this.db.tx.procesVerbalVersion.findUnique({
      where: { id: versionId },
      select: {
        pdf: { select: { id: true, name: true } },
        presidentDeSeance: { select: { firstName: true, lastName: true } },
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        procesVerbal: {
          select: { ordreDuJour: { select: { formation: true, sessionId: true, sessionName: true } } },
        },
        sessionMeetingDate: true,
        status: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
    });

    if (!procesVerbal) throw new NotFoundException();

    // Stream the cached PDF from S3 outside of any transaction.
    if (!query.forceNew && procesVerbal.pdf?.id) {
      const file$ = await this.files.getFile({ fileId: procesVerbal.pdf.id });
      if (file$) {
        return new StreamableFile(file$, {
          type: FILE_MIME_TYPES.pdf,
          disposition: contentDisposition({ name: procesVerbal.pdf.name }),
        });
      }
      // the storage lost it: rendered again from the HTML the version froze
    }

    const html = await this.findProcesVerbalDocumentQuery.handle(query);
    const buffer = await this.pdfRenderer.render(html);

    const { ordreDuJour } = procesVerbal.procesVerbal;
    if (!ordreDuJour) throw new NotFoundException();

    const name = docFileName({
      date: DateOnly.fromUtcDate(procesVerbal.sessionMeetingDate),
      formation: ordreDuJour.formation,
      presidentDeSeance: printedPresidentDeSeanceName(procesVerbal),
      sessionName: ordreDuJour.sessionName,
      type: 'PROCES_VERBAL',
      typeDeSaisine: 'TRANSPARENCE_GDS',
    });
    // the version belongs in the path: a shared one would have the validation delete the object it
    // has just written, since it renders the draft before dropping the version it replaces
    // `official-reports` is the former name of the procès-verbal: the PDFs already stored are in that folder
    const path = `sessions/${ordreDuJour.sessionId}/official-reports/${query.id}/${versionId}.pdf`;

    const [pdfFileId] = await this.files.create([{ buffer, name, path, mimeType: FILE_MIME_TYPES.pdf }]);

    if (pdfFileId) {
      // a validation sent twice renders twice: the PDF the other one attached meanwhile stays
      const { count } = await this.db.tx.procesVerbalVersion.updateMany({
        data: { pdfId: pdfFileId },
        where: { id: versionId, pdfId: procesVerbal.pdf?.id ?? null },
      });
      if (count === 0) this.files.delete([{ id: pdfFileId, path: path.split('/') }]);
    } else {
      this.logger.warn(`Failed storing the PDF file`);
    }

    return new StreamableFile(buffer, {
      disposition: contentDisposition({ name }),
      type: FILE_MIME_TYPES.pdf,
    });
  }
}
