import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockAppelACandidaturesRawQuery } from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import type { AppelACandidaturesField, AppelACandidaturesFieldChange } from '../domain/appel-a-candidatures';
import {
  AppelACandidaturesAttachmentRemoved,
  AppelACandidaturesAttachmentRenamed,
  AppelACandidaturesSignedDocumentReplaced,
  AppelACandidaturesAttachments,
  AppelACandidaturesAttachmentsAdded,
  journaledFieldOf,
} from '../domain/appel-a-candidatures-attachments';

@Injectable()
export class AppelACandidaturesAttachmentsRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  /** locks the appel: two signed documents added at the same time cannot both get through */
  @Transactional(Propagation.Mandatory)
  async find({ appelId }: { appelId: string }): Promise<AppelACandidaturesAttachments> {
    await this.db.tx.$queryRawTyped(lockAppelACandidaturesRawQuery(appelId));
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        attachments: { select: { fileId: true, type: true } },
        deadline: true,
        publishedOn: true,
        status: true,
        targetPositions: { select: { precision: true, profiled: true } },
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: appelId },
    });
    if (!appel) throw new NotFoundException();

    return AppelACandidaturesAttachments.from({
      appelId,
      attachments: appel.attachments,
      metadata: {
        deadline: DateOnly.fromOptionalUtcDate(appel.deadline),
        publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn),
        targetPositions: appel.targetPositions,
      },
      status: appel.status,
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(attachments: AppelACandidaturesAttachments): Promise<void> {
    for (const message of attachments.messages) {
      if (message instanceof AppelACandidaturesAttachmentsAdded) await this.persistAdded(message);
      else if (message instanceof AppelACandidaturesAttachmentRemoved) await this.persistRemoved(message);
      else if (message instanceof AppelACandidaturesAttachmentRenamed) await this.persistRenamed(message);
      else if (message instanceof AppelACandidaturesSignedDocumentReplaced)
        await this.persistReplaced(message);
      else assertNever(message);
    }
  }

  private async persistAdded(message: AppelACandidaturesAttachmentsAdded) {
    await this.db.tx.appelACandidaturesAttachment.createMany({
      data: message.fileIds.map((fileId) => ({ appelId: message.appelId, fileId, type: message.type })),
    });
    await this.journal(journaledFieldOf(message.type), 'ADDED', message, message.fileIds.length);
  }

  private async persistRemoved(message: AppelACandidaturesAttachmentRemoved) {
    const attachment = await this.db.tx.appelACandidaturesAttachment.delete({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesAttachmentSelect,
      where: { primaryKey: { appelId: message.appelId, fileId: message.fileId } },
    });
    this.files.delete([attachment.file]);
    await this.journal(journaledFieldOf(message.type), 'REMOVED', message, 1);
  }

  private async persistReplaced(message: AppelACandidaturesSignedDocumentReplaced) {
    const previous = await this.db.tx.appelACandidaturesAttachment.delete({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesAttachmentSelect,
      where: { primaryKey: { appelId: message.appelId, fileId: message.previousFileId } },
    });
    this.files.delete([previous.file]);
    await this.db.tx.appelACandidaturesAttachment.create({
      data: { appelId: message.appelId, fileId: message.fileId, type: 'SIGNED_DOCUMENT' },
    });
    await this.db.tx.appelACandidatures.update({
      data: { signedVersionOutdated: false },
      where: { id: message.appelId },
    });
    await this.journal('DOCUMENT_SIGNED', 'CHANGED', message, 1);
  }

  private async persistRenamed(message: AppelACandidaturesAttachmentRenamed) {
    await this.files.rename({ id: message.fileId, name: message.name });
    await this.journal('ATTACHMENT', 'CHANGED', message, 1);
  }

  /** one line per file: the history repeats "a ajouté une pièce jointe" for each file */
  private async journal(
    field: AppelACandidaturesField,
    fieldChange: AppelACandidaturesFieldChange,
    message: { appelId: string; authorId: string },
    count: number,
  ) {
    const at = this.clock.now();
    const ids = Array.from({ length: count }, () => makeId());
    await this.db.tx.appelACandidaturesChange.createMany({
      data: ids.map((id) => ({
        action: 'UPDATED',
        appelId: message.appelId,
        at,
        authorId: message.authorId,
        id,
      })),
    });
    await this.db.tx.appelACandidaturesChangedField.createMany({
      data: ids.map((changeId) => ({
        changeId,
        field,
        fieldChange,
      })),
    });
  }
}
