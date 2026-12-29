import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import {
  contentDisposition,
  FILE_MIME_TYPES,
  FileMissingFromStorage,
  filenameToMimeType,
  Files,
} from '../../../framework/files';

@Injectable()
export class FindCandidatureAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  async handle(query: { appelId: string; candidatureId: string }): Promise<StreamableFile> {
    const candidature = await this.db.tx.candidature.findUnique({
      select: {
        attachment: { select: { file: { select: { id: true, path: true } } } },
        attachmentName: true,
      } satisfies Prisma.CandidatureSelect,
      where: { appelId: query.appelId, id: query.candidatureId },
    });
    const file = candidature?.attachment?.file;
    if (!file || !candidature.attachmentName) throw new NotFoundException();

    const content = await this.files.getFile({ fileId: file.id });
    if (!content) throw new FileMissingFromStorage();

    return new StreamableFile(content, {
      // the file row is named after the identifier the site chose: the name is the one the candidature gives it
      disposition: contentDisposition({ download: true, name: candidature.attachmentName }),
      // the format the file was checked against when received, named in its path, not the extension the magistrat typed
      type: filenameToMimeType(file.path.at(-1) ?? '') ?? FILE_MIME_TYPES.bin,
    });
  }
}
