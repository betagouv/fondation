// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import { OrdreDuJourVersionDelegate } from '../../../../../generated/prisma/models';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

import { FindOrdreDuJourDocumentPdfQuery } from './find-ordre-du-jour-document-pdf.query';
import { FindOrdreDuJourDocumentQuery } from './find-ordre-du-jour-document.query';

describe('FindOrdreDuJourDocumentPdfQuery', () => {
  let tx: { ordreDuJourVersion: MockProxy<OrdreDuJourVersionDelegate> };
  let files: MockProxy<Files>;
  let query: FindOrdreDuJourDocumentPdfQuery;

  beforeEach(() => {
    tx = { ordreDuJourVersion: mock() };
    // comparing the delegate to a deep partial of the Prisma client exhausts the compiler
    const db = mock<Db>({ tx: tx as never });

    const ordreDuJourVersionFinder = mock<OrdreDuJourVersionFinder>();
    ordreDuJourVersionFinder.latest.mockResolvedValue('version-id');
    const findOrdreDuJourDocumentQuery = mock<FindOrdreDuJourDocumentQuery>();
    findOrdreDuJourDocumentQuery.handle.mockResolvedValue('<p>ODJ</p>');
    const pdfRenderer = mock<PdfRenderer>();
    pdfRenderer.render.mockResolvedValue(Buffer.from('%PDF'));

    files = mock<Files>();
    files.create.mockResolvedValue(['rendered-id']);
    query = new FindOrdreDuJourDocumentPdfQuery(
      files,
      db,
      pdfRenderer,
      findOrdreDuJourDocumentQuery,
      ordreDuJourVersionFinder,
    );

    tx.ordreDuJourVersion.findUnique.mockResolvedValue({
      presidentDeSeanceFirstName: 'Jeanne',
      presidentDeSeanceLastName: 'Martin',
      ordreDuJour: { formation: 'SIEGE', sessionId: 'session-id', sessionName: 'Transparence' },
      pdf: null,
      sessionMeetingDate: new Date('2026-02-10'),
    } as never);
  });

  it('should attach the rendered PDF to a version that holds none', async () => {
    tx.ordreDuJourVersion.updateMany.mockResolvedValue({ count: 1 });

    await query.handle({ forceNew: true, id: 'ordre-du-jour-id' });

    expect(tx.ordreDuJourVersion.updateMany).toHaveBeenCalledWith({
      data: { pdfFileId: 'rendered-id' },
      where: { id: 'version-id', pdfFileId: null },
    });
    expect(files.delete).not.toHaveBeenCalled();
  });

  it('should delete the rendered PDF when another validation attached one meanwhile', async () => {
    tx.ordreDuJourVersion.updateMany.mockResolvedValue({ count: 0 });

    await query.handle({ forceNew: true, id: 'ordre-du-jour-id' });

    expect(files.delete).toHaveBeenCalledExactlyOnceWith([
      {
        id: 'rendered-id',
        path: ['sessions', 'session-id', 'ordres-du-jour', 'ordre-du-jour-id', 'version-id.pdf'],
      },
    ]);
  });
});
