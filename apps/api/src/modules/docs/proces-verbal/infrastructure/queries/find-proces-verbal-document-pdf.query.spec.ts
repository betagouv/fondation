// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import { ProcesVerbalVersionDelegate } from '../../../../../generated/prisma/models';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';

import { FindProcesVerbalDocumentPdfQuery } from './find-proces-verbal-document-pdf.query';
import { FindProcesVerbalDocumentQuery } from './find-proces-verbal-document.query';

describe('FindProcesVerbalDocumentPdfQuery', () => {
  let tx: { procesVerbalVersion: MockProxy<ProcesVerbalVersionDelegate> };
  let files: MockProxy<Files>;
  let query: FindProcesVerbalDocumentPdfQuery;

  beforeEach(() => {
    tx = { procesVerbalVersion: mock() };
    // comparing the delegate to a deep partial of the Prisma client exhausts the compiler
    const db = mock<Db>({ tx: tx as never });

    const procesVerbalVersionFinder = mock<ProcesVerbalVersionFinder>();
    procesVerbalVersionFinder.latest.mockResolvedValue('version-id');
    const findProcesVerbalDocumentQuery = mock<FindProcesVerbalDocumentQuery>();
    findProcesVerbalDocumentQuery.handle.mockResolvedValue('<p>PV</p>');
    const pdfRenderer = mock<PdfRenderer>();
    pdfRenderer.render.mockResolvedValue(Buffer.from('%PDF'));

    files = mock<Files>();
    files.create.mockResolvedValue(['rendered-id']);
    query = new FindProcesVerbalDocumentPdfQuery(
      files,
      db,
      pdfRenderer,
      findProcesVerbalDocumentQuery,
      procesVerbalVersionFinder,
    );

    tx.procesVerbalVersion.findUnique.mockResolvedValue({
      pdf: null,
      presidentDeSeanceFirstName: 'Jeanne',
      presidentDeSeanceLastName: 'Martin',
      procesVerbal: {
        ordreDuJour: { formation: 'SIEGE', sessionId: 'session-id', sessionName: 'Transparence' },
      },
      sessionMeetingDate: new Date('2026-02-10'),
    } as never);
  });

  it('should attach the rendered PDF to a version that holds none', async () => {
    tx.procesVerbalVersion.updateMany.mockResolvedValue({ count: 1 });

    await query.handle({ forceNew: true, id: 'proces-verbal-id' });

    expect(tx.procesVerbalVersion.updateMany).toHaveBeenCalledWith({
      data: { pdfId: 'rendered-id' },
      where: { id: 'version-id', pdfId: null },
    });
    expect(files.delete).not.toHaveBeenCalled();
  });

  it('should delete the rendered PDF when another validation attached one meanwhile', async () => {
    tx.procesVerbalVersion.updateMany.mockResolvedValue({ count: 0 });

    await query.handle({ forceNew: true, id: 'proces-verbal-id' });

    expect(files.delete).toHaveBeenCalledExactlyOnceWith([
      {
        id: 'rendered-id',
        path: ['sessions', 'session-id', 'official-reports', 'proces-verbal-id', 'version-id.pdf'],
      },
    ]);
  });
});
