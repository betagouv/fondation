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
export class FindApplicationAttachmentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  async handle(query: { appelId: string; applicationId: string }): Promise<StreamableFile> {
    const application = await this.db.tx.application.findUnique({
      select: {
        attachment: { select: { file: { select: { id: true, path: true } } } },
        attachmentName: true,
      } satisfies Prisma.ApplicationSelect,
      where: { appelId: query.appelId, id: query.applicationId },
    });
    const file = application?.attachment?.file;
    if (!file || !application.attachmentName) throw new NotFoundException();

    const content = await this.files.getFile({ fileId: file.id });
    if (!content) throw new FileMissingFromStorage();

    return new StreamableFile(content, {
      // the file row is named after the identifier the site chose: the name is the one the application gives it
      disposition: contentDisposition({ download: true, name: application.attachmentName }),
      // the format the file was checked against when received, named in its path, not the extension the magistrat typed
      type: filenameToMimeType(file.path.at(-1) ?? '') ?? FILE_MIME_TYPES.bin,
    });
  }
}
