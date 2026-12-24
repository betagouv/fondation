import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import {
  lockCallForApplicationsRawQuery,
  updateCallForApplicationsPrecisionsRawQuery,
} from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import type {
  CallForApplicationsAction,
  CallForApplicationsChangedField,
  PrecisionChange,
} from '../domain/call-for-applications';
import {
  documentStatusOf,
  CallForApplicationsDocument,
  CallForApplicationsDocumentDeleted,
  CallForApplicationsDocumentGenerated,
  CallForApplicationsDocumentUpdated,
  CallForApplicationsDocumentValidated,
  type DocumentActor,
} from '../domain/call-for-applications-document';
import {
  printedRecipientsOf,
  proposedRecipientsOf,
  type Recipient,
} from '../domain/call-for-applications-recipients';

import { changedPositionOf } from './call-for-applications.repository';
import { ProfiledPosts } from './profiled-posts';
import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class CallForApplicationsDocumentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly profiledPosts: ProfiledPosts,
  ) {}

  /** the session does not carry the fonction au CSM that tells the SG and the SGA apart */
  @Transactional(Propagation.Mandatory)
  async actorOf(actor: { id: string; isAdmin: boolean }): Promise<DocumentActor> {
    const user = await this.db.tx.user.findUnique({
      select: { fonctionAuCsm: true } satisfies Prisma.UserSelect,
      where: { id: actor.id },
    });
    return { ...actor, fonctionAuCsm: user?.fonctionAuCsm ?? null };
  }

  /** a change of the call waits for the end of the transaction */
  @Transactional(Propagation.Mandatory)
  async find({ callId }: { callId: string }): Promise<CallForApplicationsDocument> {
    await this.db.tx.$queryRawTyped(lockCallForApplicationsRawQuery(callId));
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        attachments: SIGNED_DOCUMENT_SELECT,
        deadline: true,
        document: {
          select: {
            date: true,
            html: true,
            pdfId: true,
            recipients: { select: { gender: true, office: true } },
            signatory: true,
          },
        },
        id: true,
        publishedOn: true,
        signedVersionOutdated: true,
        status: true,
        targetPositions: {
          orderBy: { rank: 'asc' },
          select: {
            adaptsGuidelines: true,
            chamber: true,
            id: true,
            position: true,
            precision: true,
            profiled: true,
            profiledPostId: true,
          },
        },
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: callId },
    });
    if (!call) throw new NotFoundException();
    const proposedRecipients = proposedRecipientsOf(
      await this.db.tx.callForApplicationsRecipient.findMany({
        select: { gender: true, office: true } satisfies Prisma.CallForApplicationsRecipientSelect,
      }),
    );

    const { document } = call;
    return CallForApplicationsDocument.from({
      call: {
        deadline: DateOnly.fromOptionalUtcDate(call.deadline),
        id: call.id,
        publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn),
        signed: call.attachments.length > 0,
        status: call.status,
        targetPositions: call.targetPositions,
        type: call.type,
      },
      document: document && {
        date: DateOnly.fromUtcDate(document.date),
        html: document.html,
        recipients: printedRecipientsOf(document.recipients, proposedRecipients),
        signatory: document.signatory,
        status: documentStatusOf(call, document, call.attachments),
      },
      proposedRecipients,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(document: CallForApplicationsDocument): Promise<void> {
    for (const message of document.messages) {
      if (message instanceof CallForApplicationsDocumentDeleted) await this.persistDeleted(message);
      else if (message instanceof CallForApplicationsDocumentGenerated) await this.persistGenerated(message);
      else if (message instanceof CallForApplicationsDocumentUpdated) await this.persistUpdated(message);
      else if (message instanceof CallForApplicationsDocumentValidated) await this.persistValidated(message);
      else assertNever(message);
    }
  }

  private async persistDeleted(message: CallForApplicationsDocumentDeleted) {
    // a validation may have gone first since the document was read
    const { count } = await this.db.tx.callForApplicationsDocument.deleteMany({
      where: { callId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_DELETED', message);
  }

  private async persistGenerated(message: CallForApplicationsDocumentGenerated) {
    await this.updateCall(message);
    await this.db.tx.callForApplicationsDocument.create({
      data: {
        callId: message.id,
        date: message.metadata.date.toDate(),
        recipients: { create: [...message.metadata.recipients] },
        signatory: message.metadata.signatory,
      },
    });
    await this.journal('DOCUMENT_GENERATED', message);
  }

  private async persistUpdated(message: CallForApplicationsDocumentUpdated) {
    await this.updateCall(message);
    const previous = await this.db.tx.callForApplicationsDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsDocumentSelect,
      where: { callId: message.id },
    });
    await this.db.tx.callForApplicationsDocument.update({
      data: {
        date: message.metadata.date.toDate(),
        html: message.html,
        // a text edited or generated again catches up with its call while a kept one stays behind
        ...(message.html !== undefined && { outdated: false }),
        ...(message.backToDraft && { pdfId: null }),
        signatory: message.metadata.signatory,
      },
      where: { callId: message.id },
    });
    if (message.signedVersionOutdated)
      await this.db.tx.callForApplications.update({
        data: { signedVersionOutdated: true },
        where: { id: message.id },
      });
    if (message.backToDraft && previous?.pdf) this.files.delete([previous.pdf]);
    if (message.fields.some(({ field }) => field === 'DOCUMENT_RECIPIENTS')) {
      await this.db.tx.callForApplicationsDocumentRecipient.deleteMany({ where: { callId: message.id } });
      await this.db.tx.callForApplicationsDocumentRecipient.createMany({
        data: message.metadata.recipients.map((recipient) => ({ ...recipient, callId: message.id })),
      });
      await this.proposeRecipients(message.changedRecipients);
    }

    // a change the document does not print is an update of the call as from its form: the trace of the document dates
    // its draft from its updates
    await this.journal(message.backToDraft ? 'DOCUMENT_UPDATED' : 'UPDATED', message);
  }

  private async persistValidated(message: CallForApplicationsDocumentValidated) {
    // a change may have gone first since the pdf was rendered
    const { count } = await this.db.tx.callForApplicationsDocument.updateMany({
      data: { pdfId: message.pdfId },
      where: { callId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_VALIDATED', message);
  }

  /** the next generation proposes the civilities changed last: inserted once then updated in place since two saves may cross */
  private async proposeRecipients(recipients: readonly Recipient[]) {
    await this.db.tx.callForApplicationsRecipient.createMany({ data: [...recipients], skipDuplicates: true });
    for (const gender of ['FEMALE', 'MALE'] as const)
      await this.db.tx.callForApplicationsRecipient.updateMany({
        data: { gender },
        where: {
          office: {
            in: recipients.filter((recipient) => recipient.gender === gender).map(({ office }) => office),
          },
        },
      });
  }

  private async updateCall(
    message: CallForApplicationsDocumentGenerated | CallForApplicationsDocumentUpdated,
  ) {
    // a deletion may have gone first since the call was read
    const { count } = await this.db.tx.callForApplications.updateMany({
      data: {
        deadline: message.metadata.deadline.toDate(),
        publishedOn: message.metadata.publishedOn.toDate(),
      },
      where: { id: message.id },
    });
    if (count === 0) throw new NotFoundException();

    const changed = message.precisions.flatMap(({ line: { id, precision } }) =>
      precision === null ? [] : [{ id, precision }],
    );
    if (changed.length > 0)
      await this.db.tx.$queryRawTyped(
        updateCallForApplicationsPrecisionsRawQuery(
          message.id,
          changed.map(({ id }) => id),
          changed.map(({ precision }) => precision),
          this.clock.now(),
        ),
      );
    await this.profiledPosts.link(message, message.metadata.targetPositions, message.foundProfiledPostIds);
  }

  private async journal(
    action: CallForApplicationsAction,
    message: {
      authorId: string;
      fields?: readonly CallForApplicationsChangedField[];
      id: string;
      precisions?: readonly PrecisionChange[];
    },
  ) {
    await this.db.tx.callForApplicationsChange.create({
      data: {
        action,
        at: this.clock.now(),
        authorId: message.authorId,
        callId: message.id,
        changedPositions: {
          create: (message.precisions ?? []).map(({ change, line }) =>
            changedPositionOf('POSITION_PRECISION', change, line),
          ),
        },
        fields: {
          create: (message.fields ?? []).map(({ change, dateAfter, dateBefore, field }) => ({
            dateAfter: dateAfter?.toDate() ?? null,
            dateBefore: dateBefore?.toDate() ?? null,
            field,
            fieldChange: change,
          })),
        },
        id: makeId(),
      },
    });
  }
}
