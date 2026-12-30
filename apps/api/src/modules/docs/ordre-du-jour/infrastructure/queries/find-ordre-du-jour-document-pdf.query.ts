import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { FILE_MIME_TYPES, Files } from '../../../../framework/files';
import { PdfRenderer } from '../../../../framework/pdf';
import { docFileName } from '../../../shared/domain/doc-file-name';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

import { FindOrdreDuJourDocumentQuery } from './find-ordre-du-jour-document.query';

@Injectable()
export class FindOrdreDuJourDocumentPdfQuery {
  private readonly logger = new Logger(FindOrdreDuJourDocumentPdfQuery.name);

  constructor(
    private readonly files: Files,
    private readonly db: Db,
    private readonly pdfRenderer: PdfRenderer,
    private readonly findOrdreDuJourDocumentQuery: FindOrdreDuJourDocumentQuery,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  /** makes sure the version carries its PDF */
  async ensure(query: { id: string }): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.id });

    const version = await this.db.tx.ordreDuJourVersion.findUnique({
      select: {
        ordreDuJour: { select: { formation: true, sessionId: true, sessionName: true } },
        pdfFileId: true,
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        seanceDate: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
    });

    if (!version) throw new NotFoundException();
    if (version.pdfFileId) return;
    const { ordreDuJour } = version;

    const html = await this.findOrdreDuJourDocumentQuery.handle({ forceNew: true, id: query.id });
    const buffer = await this.pdfRenderer.render(html);

    const name = docFileName({
      date: DateOnly.fromUtcDate(version.seanceDate),
      formation: ordreDuJour.formation,
      presidentDeSeance: {
        firstName: version.presidentDeSeanceFirstName,
        lastName: version.presidentDeSeanceLastName,
      },
      sessionName: ordreDuJour.sessionName,
      type: 'ORDRE_DU_JOUR',
      typeDeSaisine: 'TRANSPARENCE_GDS',
    });

    // the version belongs in the path: a shared one would have the validation delete the object it
    // has just written, since it renders the draft before dropping the version it replaces
    const path = `sessions/${ordreDuJour.sessionId}/ordres-du-jour/${query.id}/${versionId}.pdf`;

    const [pdfFileId] = await this.files.create([{ buffer, mimeType: FILE_MIME_TYPES.pdf, name, path }]);

    if (pdfFileId) {
      // a validation sent twice renders twice: the PDF the other one attached meanwhile stays
      const { count } = await this.db.tx.ordreDuJourVersion.updateMany({
        data: { pdfFileId },
        where: { id: versionId, pdfFileId: null },
      });
      if (count === 0) this.files.delete([{ id: pdfFileId, path: path.split('/') }]);
    } else {
      this.logger.warn(`Failed storing the PDF file`);
    }
  }
}
