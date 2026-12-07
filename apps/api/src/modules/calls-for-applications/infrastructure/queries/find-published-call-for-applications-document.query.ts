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
import { isVisibleToCandidates } from '../../domain/call-for-applications-period';
import { publishedDocumentsOf } from '../../domain/published-documents';

const FILE_SELECT = { id: true, name: true, path: true } satisfies Prisma.FileSelect;

@Injectable()
export class FindPublishedCallForApplicationsDocumentQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  async handle(query: { callId: string; documentId: string }): Promise<StreamableFile> {
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        attachments: {
          // as Fondation lists them: files added together share the same time, their name orders them
          orderBy: [{ file: { createdAt: 'asc' } }, { file: { name: 'asc' } }, { fileId: 'asc' }],
          select: { file: { select: FILE_SELECT }, type: true },
        },
        document: { select: { pdf: { select: FILE_SELECT } } },
        publishedOn: true,
        status: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    const visible =
      call &&
      isVisibleToCandidates(
        { publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn), status: call.status },
        DateOnly.fromInstantInParis(this.clock.now()),
      );
    const file = visible && publishedDocumentsOf(call).find(({ id }) => id === query.documentId);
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
