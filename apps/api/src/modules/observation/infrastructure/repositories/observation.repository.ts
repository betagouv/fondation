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
  ObservationBlockEmptied,
  ObservationBlockReopened,
  Observation,
  ObservationCreated,
  ObservationDeleted,
  ObservationFileLinked,
  ObservationFileRenamed,
  ObservationFilesAttached,
  ObservationFilesDetached,
  ObservationFollowedUp,
  ObservationMemberCommentScreenshotsAttached,
  ObservationMemberCommentWritten,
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
    nominationFileId: string;
    observationId: string;
    sessionId: string;
  }): Promise<Observation> {
    const result = await this.db.tx.observation.findUnique({
      select: {
        dateReception: true,
        id: true,
        magistratId: true,
        nominationFileId: true,
        sessionId: true,
      } satisfies Prisma.ObservationSelect,
      where: {
        id: predicate.observationId,
        nominationFileId: predicate.nominationFileId,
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
        nominationFileId: true,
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
      } else if (message instanceof ObservationFilesAttached) {
        await this.persistObservationFilesAttached(message);
      } else if (message instanceof ObservationDeleted) {
        await this.persistObservationDeleted(message);
      } else if (message instanceof ObservationUpdated) {
        await this.persistObservationUpdated(message);
      } else if (message instanceof ObservationFilesDetached) {
        await this.persistObservationFilesDetached(message);
      } else if (message instanceof ObservationFileRenamed) {
        await this.persistObservationFileRenamed(message);
      } else if (message instanceof ObservationMemberCommentWritten) {
        await this.persistObservationMemberCommentWritten(message);
      } else if (message instanceof ObservationMemberCommentScreenshotsAttached) {
        await this.persistObservationMemberCommentScreenshotsAttached(message);
      } else if (message instanceof ObservationFollowedUp) {
        await this.persistObservationFollowedUp(message);
      } else if (message instanceof ObservationFileLinked) {
        await this.persistObservationFileLinked(message);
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
    const attached: ObservationFilesAttached[] = [];
    const linked: ObservationFileLinked[] = [];
    // each observation reopens the bloc of its observant: once per observant is enough
    const reopened = new Map<string, { magistratId: string; sessionId: string }>();
    for (const message of observations.flatMap(({ messages }) => messages)) {
      if (message instanceof ObservationCreated) created.push(message);
      else if (message instanceof ObservationFilesAttached) attached.push(message);
      else if (message instanceof ObservationFileLinked) linked.push(message);
      else if (message instanceof ObservationBlockReopened) {
        const { magistratId, sessionId } = message;
        reopened.set(`${sessionId}/${magistratId}`, { magistratId, sessionId });
      } else if (
        message instanceof ObservationDeleted ||
        message instanceof ObservationUpdated ||
        message instanceof ObservationFilesDetached ||
        message instanceof ObservationFileRenamed ||
        message instanceof ObservationMemberCommentWritten ||
        message instanceof ObservationMemberCommentScreenshotsAttached ||
        message instanceof ObservationFollowedUp ||
        message instanceof ObservationBlockEmptied
      ) {
        throw new Error(`${message.constructor.name} is not persisted in bulk`);
      } else assertNever(message);
    }

    // a linked file points to the file it copies, which may be attached by this same batch: attached first
    await this.db.tx.observation
      .createMany({ data: created.map(observationRow) })
      .catch(rejectObservedTwice(created));
    if (attached.length > 0) {
      await this.db.tx.observationFile.createMany({ data: attached.flatMap(attachedFileRows) });
    }
    await this.linkFiles(linked);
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

  private persistObservationFilesAttached(message: ObservationFilesAttached) {
    return this.db.tx.observationFile.createMany({ data: attachedFileRows(message) });
  }

  private async persistObservationDeleted(message: ObservationDeleted) {
    const files = await this.db.tx.observationFile.findMany({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.ObservationFileSelect,
      where: { observationId: message.id },
    });

    await this.db.tx.observation.delete({ where: { id: message.id } });
    this.files.delete(files.map(({ file }) => file));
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

  private async persistObservationFilesDetached(message: ObservationFilesDetached) {
    const detached = await this.db.tx.observationFile.findMany({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.ObservationFileSelect,
      where: { fileId: { in: [...message.fileIds] }, observationId: message.observationId },
    });

    await this.db.tx.observationFile.deleteMany({
      where: { fileId: { in: detached.map(({ file }) => file.id) }, observationId: message.observationId },
    });

    this.files.delete(detached.map(({ file }) => file));
  }

  private async persistObservationFileRenamed(message: ObservationFileRenamed) {
    const file = await this.db.tx.observationFile.findFirst({
      select: { fileId: true } satisfies Prisma.ObservationFileSelect,
      where: { fileId: message.fileId, observationId: message.observationId },
    });
    if (!file) throw new NotFoundException();

    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private async persistObservationMemberCommentWritten(message: ObservationMemberCommentWritten) {
    await this.db.tx.observationMemberComment.upsert({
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

    await this.db.tx.observationMemberCommentScreenshot.updateMany({
      data: { detachedAt: this.clock.now() },
      where: { ...comment, detachedAt: null, fileId: { notIn: embedded } },
    });
    await this.db.tx.observationMemberCommentScreenshot.updateMany({
      data: { detachedAt: null },
      where: { ...comment, detachedAt: { not: null }, fileId: { in: embedded } },
    });
  }

  private async persistObservationMemberCommentScreenshotsAttached(
    message: ObservationMemberCommentScreenshotsAttached,
  ) {
    await this.db.tx.observationMemberComment.upsert({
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

    await this.db.tx.observationMemberCommentScreenshot.createMany({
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

  private persistObservationFileLinked(message: ObservationFileLinked) {
    return this.linkFiles([message]);
  }

  /** each link copies the row of its file, under an id of its own, pointing to the same object of the storage */
  private async linkFiles(messages: readonly ObservationFileLinked[]): Promise<void> {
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
      where: { id: { in: [...new Set(messages.map(({ file }) => file.fileId))] } },
    });
    const byId = new Map(originals.map(({ id, ...file }) => [id, file]));

    const copies = messages.map((message) => {
      const original = byId.get(message.file.fileId);
      if (!original) {
        this.logger.error(`tried linking an observation to an unknown file`);
        throw new InternalServerErrorException();
      }
      return { file: { ...original, id: makeId('FileId') }, message };
    });

    await this.db.tx.file.createMany({ data: copies.map(({ file }) => file) });
    await this.db.tx.observationFile.createMany({
      data: copies.map(({ file, message }) => ({
        fileId: file.id,
        observationId: message.id,
        originalFileId: message.file.fileId,
        originalObservationId: message.file.observationId,
      })),
    });
  }
}

// the unique index catches an observant observing the dossier in another request since the domain checked it
function rejectObservedTwice(messages: readonly ObservationCreated[]) {
  return (err: unknown): never => {
    const [first] = messages;
    if (first && err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const nominationFileIds = messages.map(({ nominationFileId }) => nominationFileId);
      throw new ObservationAlreadyExist(nominationFileIds, first.magistratId);
    }
    throw err;
  };
}

function attachedFileRows(message: ObservationFilesAttached) {
  return message.files.map(
    (file) =>
      ({
        fileId: file.id,
        observationId: message.observationId,
      }) satisfies Prisma.ObservationFileCreateManyInput,
  );
}

function observationRow(message: ObservationCreated) {
  return {
    createdByUserId: message.createdByUserId,
    dateReception: message.dateReception,
    description: message.description || '',
    id: message.id,
    magistratId: message.magistratId,
    nominationFileId: message.nominationFileId,
    sessionId: message.sessionId,
  } satisfies Prisma.ObservationCreateManyInput;
}
