import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import {
  lockAppelACandidaturesRawQuery,
  updateAppelACandidaturesPrecisionsRawQuery,
} from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import type {
  AppelACandidaturesAction,
  AppelACandidaturesChangedField,
  PrecisionChange,
} from '../domain/appel-a-candidatures';
import {
  documentStatusOf,
  AppelACandidaturesDocument,
  AppelACandidaturesDocumentDeleted,
  AppelACandidaturesDocumentGenerated,
  AppelACandidaturesDocumentUpdated,
  AppelACandidaturesDocumentValidated,
  type DocumentActor,
} from '../domain/appel-a-candidatures-document';
import {
  printedRecipientsOf,
  proposedRecipientsOf,
  type Recipient,
} from '../domain/appel-a-candidatures-recipients';

import { changedPositionOf } from './appel-a-candidatures.repository';
import { ProfiledPosts } from './profiled-posts';
import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class AppelACandidaturesDocumentRepository {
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

  /** a change of the appel waits for the end of the transaction */
  @Transactional(Propagation.Mandatory)
  async find({ appelId }: { appelId: string }): Promise<AppelACandidaturesDocument> {
    await this.db.tx.$queryRawTyped(lockAppelACandidaturesRawQuery(appelId));
    const appel = await this.db.tx.appelACandidatures.findUnique({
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
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: appelId },
    });
    if (!appel) throw new NotFoundException();
    const proposedRecipients = proposedRecipientsOf(
      await this.db.tx.appelACandidaturesRecipient.findMany({
        select: { gender: true, office: true } satisfies Prisma.AppelACandidaturesRecipientSelect,
      }),
    );

    const { document } = appel;
    return AppelACandidaturesDocument.from({
      appel: {
        deadline: DateOnly.fromOptionalUtcDate(appel.deadline),
        id: appel.id,
        publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn),
        signed: appel.attachments.length > 0,
        status: appel.status,
        targetPositions: appel.targetPositions,
        type: appel.type,
      },
      document: document && {
        date: DateOnly.fromUtcDate(document.date),
        html: document.html,
        recipients: printedRecipientsOf(document.recipients, proposedRecipients),
        signatory: document.signatory,
        status: documentStatusOf(appel, document, appel.attachments),
      },
      proposedRecipients,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(document: AppelACandidaturesDocument): Promise<void> {
    for (const message of document.messages) {
      if (message instanceof AppelACandidaturesDocumentDeleted) await this.persistDeleted(message);
      else if (message instanceof AppelACandidaturesDocumentGenerated) await this.persistGenerated(message);
      else if (message instanceof AppelACandidaturesDocumentUpdated) await this.persistUpdated(message);
      else if (message instanceof AppelACandidaturesDocumentValidated) await this.persistValidated(message);
      else assertNever(message);
    }
  }

  private async persistDeleted(message: AppelACandidaturesDocumentDeleted) {
    // a validation may have gone first since the document was read
    const { count } = await this.db.tx.appelACandidaturesDocument.deleteMany({
      where: { appelId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_DELETED', message);
  }

  private async persistGenerated(message: AppelACandidaturesDocumentGenerated) {
    await this.updateAppel(message);
    await this.db.tx.appelACandidaturesDocument.create({
      data: {
        appelId: message.id,
        date: message.metadata.date.toDate(),
        recipients: { create: [...message.metadata.recipients] },
        signatory: message.metadata.signatory,
      },
    });
    await this.journal('DOCUMENT_GENERATED', message);
  }

  private async persistUpdated(message: AppelACandidaturesDocumentUpdated) {
    await this.updateAppel(message);
    const previous = await this.db.tx.appelACandidaturesDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesDocumentSelect,
      where: { appelId: message.id },
    });
    await this.db.tx.appelACandidaturesDocument.update({
      data: {
        date: message.metadata.date.toDate(),
        html: message.html,
        // a text edited or generated again catches up with its appel while a kept one stays behind
        ...(message.html !== undefined && { outdated: false }),
        ...(message.backToDraft && { pdfId: null }),
        signatory: message.metadata.signatory,
      },
      where: { appelId: message.id },
    });
    if (message.signedVersionOutdated)
      await this.db.tx.appelACandidatures.update({
        data: { signedVersionOutdated: true },
        where: { id: message.id },
      });
    if (message.backToDraft && previous?.pdf) this.files.delete([previous.pdf]);
    if (message.fields.some(({ field }) => field === 'DOCUMENT_RECIPIENTS')) {
      await this.db.tx.appelACandidaturesDocumentRecipient.deleteMany({ where: { appelId: message.id } });
      await this.db.tx.appelACandidaturesDocumentRecipient.createMany({
        data: message.metadata.recipients.map((recipient) => ({ ...recipient, appelId: message.id })),
      });
      await this.proposeRecipients(message.changedRecipients);
    }

    // a change the document does not print is an update of the appel as from its form: the trace of the document dates
    // its draft from its updates
    await this.journal(message.backToDraft ? 'DOCUMENT_UPDATED' : 'UPDATED', message);
  }

  private async persistValidated(message: AppelACandidaturesDocumentValidated) {
    // a change may have gone first since the pdf was rendered
    const { count } = await this.db.tx.appelACandidaturesDocument.updateMany({
      data: { pdfId: message.pdfId },
      where: { appelId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_VALIDATED', message);
  }

  /** the next generation proposes the civilities changed last: inserted once then updated in place since two saves may cross */
  private async proposeRecipients(recipients: readonly Recipient[]) {
    await this.db.tx.appelACandidaturesRecipient.createMany({ data: [...recipients], skipDuplicates: true });
    for (const gender of ['FEMALE', 'MALE'] as const)
      await this.db.tx.appelACandidaturesRecipient.updateMany({
        data: { gender },
        where: {
          office: {
            in: recipients.filter((recipient) => recipient.gender === gender).map(({ office }) => office),
          },
        },
      });
  }

  private async updateAppel(
    message: AppelACandidaturesDocumentGenerated | AppelACandidaturesDocumentUpdated,
  ) {
    // a deletion may have gone first since the appel was read
    const { count } = await this.db.tx.appelACandidatures.updateMany({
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
        updateAppelACandidaturesPrecisionsRawQuery(
          message.id,
          changed.map(({ id }) => id),
          changed.map(({ precision }) => precision),
          this.clock.now(),
        ),
      );
    await this.profiledPosts.link(message, message.metadata.targetPositions, message.foundProfiledPostIds);
  }

  private async journal(
    action: AppelACandidaturesAction,
    message: {
      authorId: string;
      fields?: readonly AppelACandidaturesChangedField[];
      id: string;
      precisions?: readonly PrecisionChange[];
    },
  ) {
    await this.db.tx.appelACandidaturesChange.create({
      data: {
        action,
        appelId: message.id,
        at: this.clock.now(),
        authorId: message.authorId,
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
