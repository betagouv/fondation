import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  contentDisposition,
  FILE_MIME_TYPES,
  FileMissingFromStorage,
  filenameToMimeType,
  Files,
} from '../../../framework/files';
import { isVisibleToCandidates } from '../../domain/appel-a-candidatures-period';
import { publishedDocumentsOf } from '../../domain/published-documents';

const FILE_SELECT = { id: true, name: true, path: true } satisfies Prisma.FileSelect;

@Injectable()
export class FindPublishedAppelACandidaturesDocumentQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  async handle(query: { appelId: string; documentId: string }): Promise<StreamableFile> {
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        attachments: { select: { file: { select: FILE_SELECT }, type: true } },
        publishedOn: true,
        status: true,
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.appelId },
    });
    const visible =
      appel &&
      isVisibleToCandidates(
        { publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn), status: appel.status },
        DateOnly.fromInstantInParis(this.clock.now()),
      );
    const file = visible && publishedDocumentsOf(appel).find(({ id }) => id === query.documentId);
    if (!file) throw new NotFoundException();

    const content = await this.files.getFile({ fileId: file.id });
    if (!content) throw new FileMissingFromStorage();

    return new StreamableFile(content, {
      disposition: contentDisposition({ download: true, name: file.name }),
      // the format named in its path, where Fondation stored it
      type: filenameToMimeType(file.path.at(-1) ?? '') ?? FILE_MIME_TYPES.bin,
    });
  }
}
