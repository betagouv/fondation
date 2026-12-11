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
import {
  type AddedAndRemoved,
  CallForApplications,
  type CallForApplicationsAction,
  CallForApplicationsCreated,
  CallForApplicationsDeleted,
  CallForApplicationsPublished,
  CallForApplicationsUpdated,
  CallHasApplications,
} from '../domain/call-for-applications';
import { documentStatusOf } from '../domain/call-for-applications-document';

import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class CallForApplicationsRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  /** a validation of its document waits for the end of the transaction */
  @Transactional(Propagation.Mandatory)
  async find({ id }: { id: string }): Promise<CallForApplications> {
    await this.db.tx.$queryRawTyped(lockCallForApplicationsRawQuery(id));
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        _count: { select: { applications: true } },
        attachments: SIGNED_DOCUMENT_SELECT,
        comment: true,
        deadline: true,
        document: { select: { html: true, pdfId: true, signedVersionOutdated: true } },
        id: true,
        publishedOn: true,
        status: true,
        targetCourts: { select: { adaptsGuidelines: true, courtId: true } },
        targetCourtTypes: { select: { type: true } },
        targetPositions: {
          select: { adaptsGuidelines: true, position: true, precision: true, profiled: true },
        },
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id },
    });
    if (!call) throw new NotFoundException();
    const { _count, attachments, ...props } = call;

    return CallForApplications.from({
      ...props,
      deadline: DateOnly.fromOptionalUtcDate(call.deadline),
      document: call.document && {
        isEdited: call.document.html !== null,
        status: documentStatusOf(call.status, call.document, attachments),
      },
      guidelinesAdaptations: call.targetCourts
        .filter(({ adaptsGuidelines }) => adaptsGuidelines)
        .map(({ courtId }) => courtId),
      guidelinesAdaptedPositions: call.targetPositions
        .filter(({ adaptsGuidelines }) => adaptsGuidelines)
        .map(({ position }) => position),
      // a withdrawn one included
      hasApplications: _count.applications > 0,
      profiledPositions: call.targetPositions
        .filter(({ profiled }) => profiled)
        .map(({ position, precision }) => ({ position, precision })),
      publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn),
      targetCourts: call.targetCourts.map(({ courtId }) => courtId),
      targetCourtTypes: call.targetCourtTypes.map(({ type }) => type),
      targetPositions: call.targetPositions.map(({ position }) => position),
    });
  }

  /** until the transaction ends, the other sendings under the call, its update and its deletion wait */
  @Transactional(Propagation.Mandatory)
  async lock({ id }: { id: string }): Promise<void> {
    await this.db.tx.$queryRawTyped(lockCallForApplicationsRawQuery(id));
  }

  @Transactional(Propagation.Mandatory)
  async persist(call: CallForApplications): Promise<void> {
    for (const message of call.messages) {
      if (message instanceof CallForApplicationsCreated) await this.persistCreated(message);
      else if (message instanceof CallForApplicationsDeleted) await this.persistDeleted(message);
      else if (message instanceof CallForApplicationsPublished) await this.persistPublished(message);
      else if (message instanceof CallForApplicationsUpdated) await this.persistUpdated(message);
      else assertNever(message);
    }
  }

  private async persistCreated(message: CallForApplicationsCreated) {
    await this.db.tx.callForApplications.create({
      data: {
        ...columnsOf(message.metadata),
        createdOn: message.createdOn.toDate(),
        id: message.id,
        targetCourts: { create: targetCourtsOf(message.metadata) },
        targetCourtTypes: { create: message.metadata.targetCourtTypes.map((type) => ({ type })) },
        targetPositions: { create: targetPositionsOf(message.metadata) },
      },
    });
    await this.journal('CREATED', message);
  }

  private async persistDeleted(message: CallForApplicationsDeleted) {
    // since the call was read, another deletion may have gone first, or a sending stored an application
    // (it held the lock on the call: this deletion waited for it, then the foreign key refuses it)
    const attachments = await this.db.tx.callForApplicationsAttachment.findMany({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsAttachmentSelect,
      where: { callId: message.id },
    });
    const document = await this.db.tx.callForApplicationsDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsDocumentSelect,
      where: { callId: message.id },
    });
    const { count } = await this.db.tx.callForApplications
      .deleteMany({ where: { id: message.id } })
      .catch((err: unknown) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003')
          throw new CallHasApplications();
        throw err;
      });
    if (count === 0) throw new NotFoundException();
    this.files.delete([...attachments.map(({ file }) => file), ...(document?.pdf ? [document.pdf] : [])]);

    await this.journal('DELETED', message);
  }

  private async persistPublished(message: CallForApplicationsPublished) {
    await this.db.tx.callForApplications.update({ data: { status: 'PUBLISHED' }, where: { id: message.id } });
    await this.journal('PUBLISHED', message);
  }

  private async persistUpdated(message: CallForApplicationsUpdated) {
    // a deletion may have gone first since the call was read
    const { count } = await this.db.tx.callForApplications.updateMany({
      data: columnsOf(message.metadata),
      where: { id: message.id },
    });
    if (count === 0) throw new NotFoundException();
    if (message.documentBackToDraft) await this.documentBackToDraft(message);
    if (message.editedText !== 'KEPT')
      await this.db.tx.callForApplicationsDocument.update({
        data: message.editedText === 'DISCARDED' ? { html: null, outdated: false } : { outdated: true },
        where: { callId: message.id },
      });

    await this.db.tx.callForApplicationsTargetCourtType.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetCourtType.createMany({
      data: message.metadata.targetCourtTypes.map((type) => ({ callId: message.id, type })),
    });
    await this.db.tx.callForApplicationsTargetCourt.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetCourt.createMany({
      data: targetCourtsOf(message.metadata).map((court) => ({ ...court, callId: message.id })),
    });
    await this.db.tx.callForApplicationsTargetPosition.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetPosition.createMany({
      data: targetPositionsOf(message.metadata).map((position) => ({ ...position, callId: message.id })),
    });
    await this.journal('UPDATED', message, {
      changedCourts: {
        create: [
          ...itemChangesOf(message.courts).map(({ fieldChange, item }) => ({
            courtId: item,
            field: 'TARGET_COURTS' as const,
            fieldChange,
          })),
          ...itemChangesOf(message.adaptations).map(({ fieldChange, item }) => ({
            courtId: item,
            field: 'GUIDELINES_ADAPTATION' as const,
            fieldChange,
          })),
        ],
      },
      changedPositions: {
        create: [
          ...itemChangesOf(message.positions).map(({ fieldChange, item }) => ({
            field: 'TARGET_POSITIONS' as const,
            fieldChange,
            position: item,
          })),
          ...itemChangesOf(message.profiled).map(({ fieldChange, item }) => ({
            field: 'PROFILED_POSITIONS' as const,
            fieldChange,
            position: item,
          })),
          ...itemChangesOf(message.adaptedPositions).map(({ fieldChange, item }) => ({
            field: 'GUIDELINES_ADAPTATION' as const,
            fieldChange,
            position: item,
          })),
          ...message.precisions.map(({ change, position }) => ({
            field: 'POSITION_PRECISION' as const,
            fieldChange: change,
            position,
          })),
        ],
      },
      fields: {
        create: message.fields.map(({ change, dateAfter, dateBefore, field, typeAfter, typeBefore }) => ({
          dateAfter: dateAfter?.toDate() ?? null,
          dateBefore: dateBefore?.toDate() ?? null,
          field,
          fieldChange: change,
          typeAfter,
          typeBefore,
        })),
      },
    });
    // the trace of the document dates its return to draft
    if (message.documentBackToDraft) await this.journal('DOCUMENT_UPDATED', message);
  }

  private async documentBackToDraft({ id: callId, signedVersionOutdated }: CallForApplicationsUpdated) {
    const document = await this.db.tx.callForApplicationsDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsDocumentSelect,
      where: { callId },
    });
    await this.db.tx.callForApplicationsDocument.update({
      data: { pdfId: null, ...(signedVersionOutdated && { signedVersionOutdated }) },
      where: { callId },
    });
    if (document?.pdf) this.files.delete([document.pdf]);
  }

  private async journal(
    action: CallForApplicationsAction,
    message: { authorId: string; id: string },
    details: Pick<
      Prisma.CallForApplicationsChangeCreateInput,
      'changedCourts' | 'changedPositions' | 'fields'
    > = {},
  ) {
    await this.db.tx.callForApplicationsChange.create({
      data: {
        ...details,
        action,
        at: this.clock.now(),
        authorId: message.authorId,
        callId: message.id,
        id: makeId(),
      },
    });
  }
}

function itemChangesOf<T>(items: AddedAndRemoved<T>) {
  return [
    ...items.added.map((item) => ({ fieldChange: 'ADDED' as const, item })),
    ...items.removed.map((item) => ({ fieldChange: 'REMOVED' as const, item })),
  ];
}

function targetCourtsOf(metadata: CallForApplicationsCreated['metadata']) {
  return metadata.targetCourts.map((courtId) => ({
    adaptsGuidelines: metadata.guidelinesAdaptations.includes(courtId),
    courtId,
  }));
}

function targetPositionsOf(metadata: CallForApplicationsCreated['metadata']) {
  return metadata.targetPositions.map((position) => {
    const profiled = metadata.profiledPositions.find((item) => item.position === position);
    return {
      adaptsGuidelines: metadata.guidelinesAdaptedPositions.includes(position),
      position,
      precision: profiled?.precision ?? null,
      profiled: profiled !== undefined,
    };
  });
}

function columnsOf(metadata: CallForApplicationsCreated['metadata']) {
  return {
    comment: metadata.comment,
    deadline: metadata.deadline?.toDate() ?? null,
    publishedOn: metadata.publishedOn?.toDate() ?? null,
    type: metadata.type,
  };
}
