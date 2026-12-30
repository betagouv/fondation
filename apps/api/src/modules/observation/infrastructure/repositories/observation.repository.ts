import { Propagation, Transactional } from '@nestjs-cls/transactional';
import {
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { makeId } from '../../../../utils/id';
import { fileIdsReferencedIn } from '../../../../utils/rich-text-html';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files/files';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import {
  ObservationAlreadyExist,
  ObservationAttachmentLinked,
  ObservationAttachmentRenamed,
  ObservationAttachmentsAdded,
  ObservationAttachmentsRemoved,
  ObservationBlockEmptied,
  ObservationBlockReopened,
  Observation,
  ObservationCreated,
  ObservationDeleted,
  ObservationFollowedUp,
  ObservationMembreCommentScreenshotsAttached,
  ObservationMembreCommentWritten,
  ObservationUpdated,
} from '../../domain/observation';

@Injectable()
export class ObservationRepository {
  private readonly logger = new Logger(ObservationRepository.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async findById(predicate: {
    observationId: string;
    propositionId: string;
    sessionId: string;
  }): Promise<Observation> {
    const result = await this.db.tx.observation.findUnique({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        propositionId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: {
        id: predicate.observationId,
        propositionId: predicate.propositionId,
        sessionId: predicate.sessionId,
      },
    });

    if (!result) throw new NotFoundException();
    await this.assertSessionIsOpen(result);

    return Observation.from(result);
  }

  /** every observation must belong to the session, or none is returned */
  async findAllInSession(predicate: {
    observationIds: readonly string[];
    sessionId: string;
  }): Promise<Observation[]> {
    const ids = new Set(predicate.observationIds);
    const results = await this.db.tx.observation.findMany({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        propositionId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { id: { in: [...ids] }, sessionId: predicate.sessionId },
    });

    if (results.length !== ids.size) throw new NotFoundException();
    await this.assertSessionIsOpen(predicate);

    return results.map((result) => Observation.from(result));
  }

  private async assertSessionIsOpen(predicate: { sessionId: string }): Promise<void> {
    const state = await this.sessions.internalFindSessionState(predicate);
    if (state !== 'OPEN') {
      this.logger.warn(`tried updating an observation of a ${state.toLowerCase()} session`);
      throw new ForbiddenException();
    }
  }

  async isLastOfObservant(observation: Observation): Promise<boolean> {
    const others = await this.db.tx.observation.count({
      where: {
        id: { not: observation.id },
        magistratId: observation.magistratId,
        sessionId: observation.sessionId,
      },
    });
    return others === 0;
  }

  @Transactional(Propagation.Mandatory)
  async persist(observation: Observation): Promise<void> {
    for (const message of observation.messages) {
      if (message instanceof ObservationCreated) {
        await this.persistObservationCreated(message);
      } else if (message instanceof ObservationAttachmentsAdded) {
        await this.persistObservationAttachmentsAdded(message);
      } else if (message instanceof ObservationDeleted) {
        await this.persistObservationDeleted(message);
      } else if (message instanceof ObservationUpdated) {
        await this.persistObservationUpdated(message);
      } else if (message instanceof ObservationAttachmentsRemoved) {
        await this.persistObservationAttachmentsRemoved(message);
      } else if (message instanceof ObservationAttachmentRenamed) {
        await this.persistObservationAttachmentRenamed(message);
      } else if (message instanceof ObservationMembreCommentWritten) {
        await this.persistObservationMembreCommentWritten(message);
      } else if (message instanceof ObservationMembreCommentScreenshotsAttached) {
        await this.persistObservationMembreCommentScreenshotsAttached(message);
      } else if (message instanceof ObservationFollowedUp) {
        await this.persistObservationFollowedUp(message);
      } else if (message instanceof ObservationAttachmentLinked) {
        await this.persistObservationAttachmentLinked(message);
      } else if (message instanceof ObservationBlockEmptied) {
        await this.persistObservationBlockEmptied(message);
      } else if (message instanceof ObservationBlockReopened) {
        await this.persistObservationBlockReopened(message);
      } else {
        assertNever(message);
      }
    }
  }

  /** observations created together are written by kind of event, whatever their number */
  @Transactional(Propagation.Mandatory)
  async persistAll(observations: readonly Observation[]): Promise<void> {
    const created: ObservationCreated[] = [];
    const added: ObservationAttachmentsAdded[] = [];
    const linked: ObservationAttachmentLinked[] = [];
    // each observation reopens the bloc of its observant: once per observant is enough
    const reopened = new Map<string, { magistratId: string; sessionId: string }>();
    for (const message of observations.flatMap(({ messages }) => messages)) {
      if (message instanceof ObservationCreated) created.push(message);
      else if (message instanceof ObservationAttachmentsAdded) added.push(message);
      else if (message instanceof ObservationAttachmentLinked) linked.push(message);
      else if (message instanceof ObservationBlockReopened) {
        const { magistratId, sessionId } = message;
        reopened.set(`${sessionId}/${magistratId}`, { magistratId, sessionId });
      } else if (
        message instanceof ObservationDeleted ||
        message instanceof ObservationUpdated ||
        message instanceof ObservationAttachmentsRemoved ||
        message instanceof ObservationAttachmentRenamed ||
        message instanceof ObservationMembreCommentWritten ||
        message instanceof ObservationMembreCommentScreenshotsAttached ||
        message instanceof ObservationFollowedUp ||
        message instanceof ObservationBlockEmptied
      ) {
        throw new Error(`${message.constructor.name} is not persisted in bulk`);
      } else assertNever(message);
    }

    // a linked attachment points to the one it copies, which may be added by this same batch: added first
    await this.db.tx.observation
      .createMany({ data: created.map(observationRow) })
      .catch(rejectObservedTwice(created));
    if (added.length > 0) {
      await this.db.tx.observationAttachment.createMany({ data: added.flatMap(addedAttachmentRows) });
    }
    await this.linkAttachments(linked);
    if (reopened.size > 0) {
      await this.db.tx.observationBlockTracking.updateMany({
        data: { status: 'IN_PROGRESS' },
        where: { OR: [...reopened.values()] },
      });
    }
  }

  private persistObservationCreated(message: ObservationCreated) {
    return this.db.tx.observation
      .create({ data: observationRow(message) })
      .catch(rejectObservedTwice([message]));
  }

  private persistObservationAttachmentsAdded(message: ObservationAttachmentsAdded) {
    return this.db.tx.observationAttachment.createMany({ data: addedAttachmentRows(message) });
  }

  private async persistObservationDeleted(message: ObservationDeleted) {
    const attachments = await this.db.tx.observationAttachment.findMany({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.ObservationAttachmentSelect,
      where: { observationId: message.id },
    });

    await this.db.tx.observation.delete({ where: { id: message.id } });
    this.files.delete(attachments.map(({ file }) => file));
  }

  private async persistObservationBlockEmptied(message: ObservationBlockEmptied) {
    await this.db.tx.observationBlockTracking.deleteMany({
      where: { magistratId: message.magistratId, sessionId: message.sessionId },
    });

    const { count } = await this.db.tx.observantAudition.deleteMany({
      where: { magistratId: message.magistratId, sessionId: message.sessionId },
    });
    if (count === 0) return;

    await this.db.tx.observantAuditionVersion.create({
      data: {
        date: null,
        impersonatorId: message.impersonatorId,
        magistratId: message.magistratId,
        sessionId: message.sessionId,
        time: null,
        writtenAt: this.clock.now(),
        writtenBy: message.userId,
      },
    });
  }

  private persistObservationBlockReopened(message: ObservationBlockReopened) {
    return this.db.tx.observationBlockTracking.updateMany({
      data: { status: 'IN_PROGRESS' },
      where: { magistratId: message.magistratId, sessionId: message.sessionId },
    });
  }

  private persistObservationUpdated(message: ObservationUpdated) {
    return this.db.tx.observation.update({
      data: {
        dateReception: message.data.dateReception,
        description: message.data.description,
        magistratId: message.data.magistratId,
      },
      where: { id: message.id },
    });
  }

  private async persistObservationAttachmentsRemoved(message: ObservationAttachmentsRemoved) {
    const removed = await this.db.tx.observationAttachment.findMany({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.ObservationAttachmentSelect,
      where: { fileId: { in: [...message.fileIds] }, observationId: message.observationId },
    });

    await this.db.tx.observationAttachment.deleteMany({
      where: { fileId: { in: removed.map(({ file }) => file.id) }, observationId: message.observationId },
    });

    this.files.delete(removed.map(({ file }) => file));
  }

  private async persistObservationAttachmentRenamed(message: ObservationAttachmentRenamed) {
    const attachment = await this.db.tx.observationAttachment.findFirst({
      select: { fileId: true } satisfies Prisma.ObservationAttachmentSelect,
      where: { fileId: message.fileId, observationId: message.observationId },
    });
    if (!attachment) throw new NotFoundException();

    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private async persistObservationMembreCommentWritten(message: ObservationMembreCommentWritten) {
    await this.db.tx.observationMembreComment.upsert({
      create: {
        comment: message.comment,
        observationId: message.observationId,
        userId: message.userId,
      },
      update: {
        comment: message.comment,
        updatedAt: new Date(),
      },
      where: {
        primaryKey: {
          observationId: message.observationId,
          userId: message.userId,
        },
      },
    });
    await this.syncScreenshotsWith(message);
  }

  private async syncScreenshotsWith(message: { comment: string; observationId: string; userId: string }) {
    const embedded = [...fileIdsReferencedIn(message.comment)];
    const comment = { observationId: message.observationId, userId: message.userId };

    await this.db.tx.observationMembreCommentScreenshot.updateMany({
      data: { detachedAt: this.clock.now() },
      where: { ...comment, detachedAt: null, fileId: { notIn: embedded } },
    });
    await this.db.tx.observationMembreCommentScreenshot.updateMany({
      data: { detachedAt: null },
      where: { ...comment, detachedAt: { not: null }, fileId: { in: embedded } },
    });
  }

  private async persistObservationMembreCommentScreenshotsAttached(
    message: ObservationMembreCommentScreenshotsAttached,
  ) {
    await this.db.tx.observationMembreComment.upsert({
      create: {
        comment: '',
        observationId: message.observationId,
        userId: message.userId,
      },
      update: {},
      where: {
        primaryKey: {
          observationId: message.observationId,
          userId: message.userId,
        },
      },
    });

    await this.db.tx.observationMembreCommentScreenshot.createMany({
      data: message.files.map((file) => ({
        fileId: file.id,
        observationId: message.observationId,
        userId: message.userId,
      })),
      skipDuplicates: true,
    });
  }

  private async persistObservationFollowedUp(message: ObservationFollowedUp) {
    if (message.followUp === null) {
      await this.db.tx.observation.update({
        data: {
          followedUpAt: null,
          followedUpByUserId: null,
          followUp: null,
          followUpComment: null,
        },
        where: { id: message.id },
      });
    } else {
      await this.db.tx.observation.update({
        data: {
          followedUpAt: new Date(),
          followedUpByUserId: message.userId,
          followUp: message.followUp.status,
          followUpComment: message.followUp.comment,
        },
        where: { id: message.id },
      });
    }
  }

  private persistObservationAttachmentLinked(message: ObservationAttachmentLinked) {
    return this.linkAttachments([message]);
  }

  /** each link copies the row of its file, under an id of its own, pointing to the same object of the storage */
  private async linkAttachments(messages: readonly ObservationAttachmentLinked[]): Promise<void> {
    if (messages.length === 0) return;

    const originals = await this.db.tx.file.findMany({
      select: {
        bucket: true,
        createdAt: true,
        createdById: true,
        id: true,
        name: true,
        path: true,
        sizeInBytes: true,
      } satisfies Prisma.FileSelect,
      where: { id: { in: [...new Set(messages.map(({ attachment }) => attachment.fileId))] } },
    });
    const byId = new Map(originals.map(({ id, ...file }) => [id, file]));

    const copies = messages.map((message) => {
      const original = byId.get(message.attachment.fileId);
      if (!original) {
        this.logger.error(`tried linking an observation to an unknown file`);
        throw new InternalServerErrorException();
      }
      return { file: { ...original, id: makeId('FileId') }, message };
    });

    await this.db.tx.file.createMany({ data: copies.map(({ file }) => file) });
    await this.db.tx.observationAttachment.createMany({
      data: copies.map(({ file, message }) => ({
        fileId: file.id,
        observationId: message.id,
        originalFileId: message.attachment.fileId,
        originalObservationId: message.attachment.observationId,
      })),
    });
  }
}

// the unique index catches an observant observing the proposition in another request since the domain checked it
function rejectObservedTwice(messages: readonly ObservationCreated[]) {
  return (err: unknown): never => {
    const [first] = messages;
    if (first && err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const propositionIds = messages.map(({ propositionId }) => propositionId);
      throw new ObservationAlreadyExist(propositionIds, first.magistratId);
    }
    throw err;
  };
}

function addedAttachmentRows(message: ObservationAttachmentsAdded) {
  return message.files.map(
    (file) =>
      ({
        fileId: file.id,
        observationId: message.observationId,
      }) satisfies Prisma.ObservationAttachmentCreateManyInput,
  );
}

function observationRow(message: ObservationCreated) {
  return {
    createdByUserId: message.createdByUserId,
    dateReception: message.dateReception,
    description: message.description || '',
    id: message.id,
    magistratId: message.magistratId,
    propositionId: message.propositionId,
    sessionId: message.sessionId,
  } satisfies Prisma.ObservationCreateManyInput;
}
