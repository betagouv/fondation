import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { fileIdsReferencedIn } from '../../../../utils/rich-text-html';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { TransparenceService } from '../../transparence/infrastructure/transparence.service';
import {
  AttachedFilesToSynthese,
  DetachedFilesFromSynthese,
  IncludedFilesInSyntheseContent,
  RenamedSyntheseFile,
  Synthese,
  SyntheseContentWritten,
  SyntheseCreated,
  UpdatedSyntheseReaderList,
} from '../domain/synthese';

@Injectable()
export class SyntheseRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async isSessionArchived(query: { sessionId: string }): Promise<boolean> {
    const state = await this.sessions.internalFindSessionState(query);
    if (state === 'DELETED') throw new NotFoundException();

    return state === 'ARCHIVED';
  }

  isNominationFileLocked(query: { nominationFileId: string }): Promise<boolean> {
    return this.sessions.internalIsNominationFileLocked(query);
  }

  async find(query: { sessionId: string; nominationFileId: string }) {
    const sessionIsArchived = await this.isSessionArchived(query);
    const synthese = await this.db.tx.synthese.findUnique({
      where: { nominationFileId: query.nominationFileId, nominationFile: { sessionId: query.sessionId } },
      select: {
        authorId: true,
        nominationFileId: true,
        readers: { select: { userId: true } },
      } satisfies Prisma.SyntheseSelect,
    });
    if (!synthese) throw new NotFoundException();

    return Synthese.from({
      authorId: synthese.authorId,
      id: synthese.nominationFileId,
      readerIds: synthese.readers.map(({ userId }) => userId),
      sessionId: query.sessionId,
      sessionIsArchived,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(synthese: Synthese) {
    for (const message of synthese.messages) {
      if (message instanceof SyntheseCreated) await this.persistSyntheseCreated(message);
      else if (message instanceof AttachedFilesToSynthese) await this.persistAttachedFilesToSynthese(message);
      else if (message instanceof DetachedFilesFromSynthese)
        await this.persistDetachedFilesFromSynthese(message);
      else if (message instanceof RenamedSyntheseFile) await this.persistRenamedSyntheseFile(message);
      else if (message instanceof IncludedFilesInSyntheseContent)
        await this.persistIncludedFilesInSyntheseContent(message);
      else if (message instanceof SyntheseContentWritten) await this.persistSyntheseContentWritten(message);
      else if (message instanceof UpdatedSyntheseReaderList)
        await this.persistUpdatedSyntheseReaderList(message);
      else assertNever(message);
    }
  }

  private persistSyntheseCreated(message: SyntheseCreated) {
    return this.db.tx.dossierDeNomination.update({
      where: { id: message.nominationFileId, sessionId: message.sessionId },
      data: {
        synthese: { upsert: { create: { content: '' }, update: {} } },
      },
    });
  }

  private persistAttachedFilesToSynthese(message: AttachedFilesToSynthese) {
    return this.db.tx.synthese.update({
      where: { nominationFileId: message.id },
      data: {
        attachments: {
          createMany: { data: message.fileIds.map((fileId) => ({ fileId })) },
        },
      },
    });
  }

  private async persistDetachedFilesFromSynthese(message: DetachedFilesFromSynthese) {
    // a file attached elsewhere is not this synthèse's to delete
    const where = { fileId: { in: [...message.fileIds] }, syntheseId: message.id };
    const attachments = await this.db.tx.syntheseAttachment.findMany({
      where,
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.SyntheseAttachmentSelect,
    });

    await this.db.tx.syntheseAttachment.deleteMany({ where });

    this.files.delete(attachments.map(({ file }) => file));
  }

  private async persistRenamedSyntheseFile(message: RenamedSyntheseFile) {
    const attachment = await this.db.tx.syntheseAttachment.findFirst({
      select: { fileId: true } satisfies Prisma.SyntheseAttachmentSelect,
      where: { fileId: message.fileId, syntheseId: message.id },
    });
    if (!attachment) throw new NotFoundException();

    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private persistIncludedFilesInSyntheseContent(message: IncludedFilesInSyntheseContent) {
    return this.db.tx.synthese.update({
      where: { nominationFileId: message.id },
      data: {
        screenshots: {
          createMany: { data: message.fileIds.map((fileId) => ({ fileId })) },
        },
      },
    });
  }

  private async persistSyntheseContentWritten(message: SyntheseContentWritten) {
    await this.db.tx.synthese.update({
      data: {
        content: message.content,
        ...(message.newAuthorId ? { authorId: message.newAuthorId } : {}),
      },
      where: { nominationFileId: message.id },
    });
    await this.syncScreenshotsWith(message);
  }

  private async syncScreenshotsWith(message: { content: string; id: string }) {
    const embedded = [...fileIdsReferencedIn(message.content)];

    await this.db.tx.syntheseScreenshot.updateMany({
      data: { detachedAt: this.clock.now() },
      where: { detachedAt: null, fileId: { notIn: embedded }, syntheseId: message.id },
    });
    await this.db.tx.syntheseScreenshot.updateMany({
      data: { detachedAt: null },
      where: { detachedAt: { not: null }, fileId: { in: embedded }, syntheseId: message.id },
    });
  }

  private persistUpdatedSyntheseReaderList(message: UpdatedSyntheseReaderList) {
    return this.db.tx.synthese.update({
      where: { nominationFileId: message.id },
      data: {
        readers: {
          deleteMany: {},
          createMany: { data: message.readerIds.map((userId) => ({ userId })) },
        },
      },
    });
  }
}
