import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockCallForApplicationsRawQuery } from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import type {
  CallForApplicationsField,
  CallForApplicationsFieldChange,
} from '../domain/call-for-applications';
import {
  CallForApplicationsAttachmentRemoved,
  CallForApplicationsAttachmentRenamed,
  CallForApplicationsSignedDocumentReplaced,
  CallForApplicationsAttachments,
  CallForApplicationsAttachmentsAdded,
  journaledFieldOf,
} from '../domain/call-for-applications-attachments';

@Injectable()
export class CallForApplicationsAttachmentsRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  /** locks the call: two signed documents added at the same time cannot both get through */
  @Transactional(Propagation.Mandatory)
  async find({ callId }: { callId: string }): Promise<CallForApplicationsAttachments> {
    await this.db.tx.$queryRawTyped(lockCallForApplicationsRawQuery(callId));
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        attachments: { select: { fileId: true, type: true } },
        deadline: true,
        publishedOn: true,
        status: true,
        targetPositions: { select: { precision: true, profiled: true } },
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: callId },
    });
    if (!call) throw new NotFoundException();

    return CallForApplicationsAttachments.from({
      attachments: call.attachments,
      callId,
      metadata: {
        deadline: DateOnly.fromOptionalUtcDate(call.deadline),
        publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn),
        targetPositions: call.targetPositions,
      },
      status: call.status,
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(attachments: CallForApplicationsAttachments): Promise<void> {
    for (const message of attachments.messages) {
      if (message instanceof CallForApplicationsAttachmentsAdded) await this.persistAdded(message);
      else if (message instanceof CallForApplicationsAttachmentRemoved) await this.persistRemoved(message);
      else if (message instanceof CallForApplicationsAttachmentRenamed) await this.persistRenamed(message);
      else if (message instanceof CallForApplicationsSignedDocumentReplaced)
        await this.persistReplaced(message);
      else assertNever(message);
    }
  }

  private async persistAdded(message: CallForApplicationsAttachmentsAdded) {
    await this.db.tx.callForApplicationsAttachment.createMany({
      data: message.fileIds.map((fileId) => ({ callId: message.callId, fileId, type: message.type })),
    });
    await this.journal(journaledFieldOf(message.type), 'ADDED', message, message.fileIds.length);
  }

  private async persistRemoved(message: CallForApplicationsAttachmentRemoved) {
    const attachment = await this.db.tx.callForApplicationsAttachment.delete({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsAttachmentSelect,
      where: { primaryKey: { callId: message.callId, fileId: message.fileId } },
    });
    this.files.delete([attachment.file]);
    await this.journal(journaledFieldOf(message.type), 'REMOVED', message, 1);
  }

  private async persistReplaced(message: CallForApplicationsSignedDocumentReplaced) {
    const previous = await this.db.tx.callForApplicationsAttachment.delete({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsAttachmentSelect,
      where: { primaryKey: { callId: message.callId, fileId: message.previousFileId } },
    });
    this.files.delete([previous.file]);
    await this.db.tx.callForApplicationsAttachment.create({
      data: { callId: message.callId, fileId: message.fileId, type: 'SIGNED_DOCUMENT' },
    });
    await this.db.tx.callForApplications.update({
      data: { signedVersionOutdated: false },
      where: { id: message.callId },
    });
    await this.journal('DOCUMENT_SIGNED', 'CHANGED', message, 1);
  }

  private async persistRenamed(message: CallForApplicationsAttachmentRenamed) {
    await this.files.rename({ id: message.fileId, name: message.name });
    await this.journal('ATTACHMENT', 'CHANGED', message, 1);
  }

  /** one line per file: the history repeats "a ajouté une pièce jointe" for each file */
  private async journal(
    field: CallForApplicationsField,
    fieldChange: CallForApplicationsFieldChange,
    message: { authorId: string; callId: string },
    count: number,
  ) {
    const at = this.clock.now();
    const ids = Array.from({ length: count }, () => makeId());
    await this.db.tx.callForApplicationsChange.createMany({
      data: ids.map((id) => ({
        action: 'UPDATED',
        at,
        authorId: message.authorId,
        callId: message.callId,
        id,
      })),
    });
    await this.db.tx.callForApplicationsChangedField.createMany({
      data: ids.map((changeId) => ({
        changeId,
        field,
        fieldChange,
      })),
    });
  }
}
