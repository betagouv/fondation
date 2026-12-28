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
  type CallForApplicationsField,
  type CallForApplicationsFieldChange,
  CallForApplicationsDeleted,
  CallForApplicationsPublished,
  CallForApplicationsUpdated,
  CallHasApplications,
} from '../domain/call-for-applications';
import { documentStatusOf } from '../domain/call-for-applications-document';
import type { TargetPosition } from '../domain/target-position';

import { ProfiledPosts } from './profiled-posts';
import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class CallForApplicationsRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly profiledPosts: ProfiledPosts,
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
        document: { select: { html: true, pdfId: true } },
        id: true,
        publishedOn: true,
        signedVersionOutdated: true,
        status: true,
        targetJuridictions: { select: { adaptsGuidelines: true, juridictionId: true } },
        targetJuridictionTypes: { select: { type: true } },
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
      where: { id },
    });
    if (!call) throw new NotFoundException();
    const { _count, attachments, signedVersionOutdated: _, ...props } = call;
    const documentStatus = documentStatusOf(call, call.document, attachments);

    return CallForApplications.from({
      ...props,
      deadline: DateOnly.fromOptionalUtcDate(call.deadline),
      document: documentStatus && {
        isEdited: (call.document?.html ?? null) !== null,
        isGenerated: call.document !== null,
        status: documentStatus,
      },
      guidelinesAdaptations: call.targetJuridictions
        .filter(({ adaptsGuidelines }) => adaptsGuidelines)
        .map(({ juridictionId }) => juridictionId),
      // a withdrawn one included
      hasApplications: _count.applications > 0,
      publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn),
      targetJuridictions: call.targetJuridictions.map(({ juridictionId }) => juridictionId),
      targetJuridictionTypes: call.targetJuridictionTypes.map(({ type }) => type),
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
    await this.profiledPosts.ensureKnown(message.metadata.targetPositions);
    await this.db.tx.callForApplications.create({
      data: {
        ...columnsOf(message.metadata),
        createdOn: message.createdOn.toDate(),
        id: message.id,
        targetJuridictions: { create: targetJuridictionsOf(message.metadata) },
        targetJuridictionTypes: { create: message.metadata.targetJuridictionTypes.map((type) => ({ type })) },
        targetPositions: {
          create: message.metadata.targetPositions.map((line, rank) => ({
            ...line,
            precisionTypedAt: line.precision === null ? null : this.clock.now(),
            rank,
          })),
        },
      },
    });
    await this.profiledPosts.link(message, message.metadata.targetPositions, message.foundProfiledPostIds);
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
      data: {
        ...columnsOf(message.metadata),
        ...(message.signedVersionOutdated && { signedVersionOutdated: true }),
      },
      where: { id: message.id },
    });
    if (count === 0) throw new NotFoundException();
    if (message.documentBackToDraft) await this.documentBackToDraft(message);
    if (message.editedText !== 'KEPT')
      await this.db.tx.callForApplicationsDocument.update({
        data: message.editedText === 'DISCARDED' ? { html: null, outdated: false } : { outdated: true },
        where: { callId: message.id },
      });

    await this.db.tx.callForApplicationsTargetJuridictionType.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetJuridictionType.createMany({
      data: message.metadata.targetJuridictionTypes.map((type) => ({ callId: message.id, type })),
    });
    await this.db.tx.callForApplicationsTargetJuridiction.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetJuridiction.createMany({
      data: targetJuridictionsOf(message.metadata).map((juridiction) => ({
        ...juridiction,
        callId: message.id,
      })),
    });
    await this.profiledPosts.ensureKnown(message.metadata.targetPositions);
    // a line written again keeps the date of its precision unless the update types it
    const typedAt = new Map(
      (
        await this.db.tx.callForApplicationsTargetPosition.findMany({
          select: {
            id: true,
            precisionTypedAt: true,
          } satisfies Prisma.CallForApplicationsTargetPositionSelect,
          where: { callId: message.id },
        })
      ).map(({ id, precisionTypedAt }) => [id, precisionTypedAt]),
    );
    const retyped = new Set(message.precisions.map(({ line }) => line.id));
    await this.db.tx.callForApplicationsTargetPosition.deleteMany({ where: { callId: message.id } });
    await this.db.tx.callForApplicationsTargetPosition.createMany({
      data: message.metadata.targetPositions.map((line, rank) => ({
        ...line,
        callId: message.id,
        precisionTypedAt:
          line.precision === null
            ? null
            : retyped.has(line.id)
              ? this.clock.now()
              : (typedAt.get(line.id) ?? this.clock.now()),
        rank,
      })),
    });
    await this.profiledPosts.link(message, message.metadata.targetPositions, message.foundProfiledPostIds);
    await this.journal('UPDATED', message, {
      changedJuridictions: {
        create: [
          ...itemChangesOf(message.juridictions).map(({ fieldChange, item }) => ({
            field: 'TARGET_JURIDICTIONS' as const,
            fieldChange,
            juridictionId: item,
          })),
          ...itemChangesOf(message.adaptations).map(({ fieldChange, item }) => ({
            field: 'GUIDELINES_ADAPTATION' as const,
            fieldChange,
            juridictionId: item,
          })),
        ],
      },
      changedPositions: {
        create: [
          ...itemChangesOf(message.positions).map(({ fieldChange, item }) =>
            changedPositionOf('TARGET_POSITIONS', fieldChange, item),
          ),
          ...itemChangesOf(message.adaptedPositions).map(({ fieldChange, item }) =>
            changedPositionOf('GUIDELINES_ADAPTATION', fieldChange, item),
          ),
          ...message.precisions.map(({ change, line }) =>
            changedPositionOf('POSITION_PRECISION', change, line),
          ),
          ...message.profiledPosts.map((line) => changedPositionOf('PROFILED_POST', 'CHANGED', line)),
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

  private async documentBackToDraft({ id: callId }: CallForApplicationsUpdated) {
    const document = await this.db.tx.callForApplicationsDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.CallForApplicationsDocumentSelect,
      where: { callId },
    });
    await this.db.tx.callForApplicationsDocument.update({
      data: { pdfId: null },
      where: { callId },
    });
    if (document?.pdf) this.files.delete([document.pdf]);
  }

  private async journal(
    action: CallForApplicationsAction,
    message: { authorId: string; id: string },
    details: Pick<
      Prisma.CallForApplicationsChangeCreateInput,
      'changedJuridictions' | 'changedPositions' | 'fields'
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

function targetJuridictionsOf(metadata: CallForApplicationsCreated['metadata']) {
  return metadata.targetJuridictions.map((juridictionId) => ({
    adaptsGuidelines: metadata.guidelinesAdaptations.includes(juridictionId),
    juridictionId,
  }));
}

/** the journal names a post by its id and keeps what it was: the call may remove it since */
export function changedPositionOf(
  field: CallForApplicationsField,
  fieldChange: CallForApplicationsFieldChange,
  line: TargetPosition,
) {
  return {
    chamber: line.chamber,
    field,
    fieldChange,
    position: line.position,
    profiled: line.profiled,
    targetPositionId: line.id,
  };
}

function columnsOf(metadata: CallForApplicationsCreated['metadata']) {
  return {
    comment: metadata.comment,
    deadline: metadata.deadline?.toDate() ?? null,
    publishedOn: metadata.publishedOn?.toDate() ?? null,
    type: metadata.type,
  };
}
