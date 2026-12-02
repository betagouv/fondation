import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { makeId } from '../../../../utils/id';
import { assertIsDefined } from '../../../../utils/is-defined';
import { FILE_MIME_TYPES, Files } from '../../../framework/files';
import { PdfRenderer } from '../../../framework/pdf';
import { DocumentChangedWhileValidated } from '../../domain/call-for-applications-document';
import { CallForApplicationsDocumentRepository } from '../call-for-applications-document.repository';
import { CallForApplicationsDocumentHtmlFinder } from '../finders/call-for-applications-document-html.finder';

@Injectable()
export class ValidateCallForApplicationsDocumentUseCase {
  constructor(
    private readonly documents: CallForApplicationsDocumentRepository,
    private readonly files: Files,
    private readonly html: CallForApplicationsDocumentHtmlFinder,
    private readonly pdfRenderer: PdfRenderer,
  ) {}

  // the pdf is rendered and stored out of the transaction to not hold a connection for seconds
  async handle(command: { actor: { id: string; isAdmin: boolean }; callId: string }): Promise<void> {
    const { fileName, html } = await this.checked(command);
    const id = makeId('FileId');
    const path = `docs/${id}.pdf`;
    const [pdfId] = await this.files.create([
      {
        buffer: await this.pdfRenderer.render(html),
        meta: { id },
        mimeType: FILE_MIME_TYPES.pdf,
        name: fileName,
        path,
      },
    ]);
    const pdf = { id: assertIsDefined(pdfId), path: path.split('/') };

    await this.settle({ ...command, html, pdfId: pdf.id }).catch((error: unknown) => {
      this.files.delete([pdf]);
      throw error;
    });
  }

  @Transactional()
  private async checked(command: { actor: { id: string; isAdmin: boolean }; callId: string }) {
    const document = await this.documents.find(command);
    document.ensureValidatable(await this.documents.actorOf(command.actor));

    return this.html.find(command);
  }

  @Transactional()
  private async settle(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    html: string;
    pdfId: string;
  }): Promise<void> {
    const document = await this.documents.find(command);
    if ((await this.html.find(command)).html !== command.html) throw new DocumentChangedWhileValidated();

    document.validate({ actor: await this.documents.actorOf(command.actor), pdfId: command.pdfId });
    await this.documents.persist(document);
  }
}
