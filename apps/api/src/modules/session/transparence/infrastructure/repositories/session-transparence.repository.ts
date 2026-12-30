import { Propagation, Transactional } from '@nestjs-cls/transactional';
import {
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { insertLodamPropositionsRawQuery } from '../../../../../generated/prisma/sql';
import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { isDefined } from '../../../../../utils/is-defined';
import { timeOnlyToDate } from '../../../../../utils/time-only';
import { SessionDocInvalidation } from '../../../../docs/shared/domain/doc-invalidation';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { RapportService } from '../../../../rapport/rapport.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { PriorityEnum } from '../../../../shared/priority.enum';
import {
  LodamSessionTransparencePropositionsCreated,
  SessionTransparence,
  SessionTransparenceAffectationVersionCreated,
  SessionTransparenceAffectationVersionPublished,
  SessionTransparenceArchived,
  SessionTransparenceAttachmentAdded,
  SessionTransparenceAttachmentRemoved,
  SessionTransparenceAttachmentRenamed,
  SessionTransparenceAuditionRequestDefined,
  SessionTransparenceAuditionScheduled,
  SessionTransparenceAuditionsPublished,
  SessionTransparenceAuditionUnScheduled,
  SessionTransparenceCommentWritten,
  SessionTransparenceCreated,
  SessionTransparenceDeleted,
  SessionTransparenceIsArchived,
  SessionTransparenceIssueDefined,
  SessionTransparenceLolfiPropositionsAssociated,
  SessionTransparencePropositionAlertHidden,
  SessionTransparencePropositionAttachmentAdded,
  SessionTransparencePropositionAttachmentRemoved,
  SessionTransparencePropositionAttachmentRenamed,
  SessionTransparencePropositionMembreMemoWritten,
  SessionTransparencePropositionMembresDeportesUpdated,
  SessionTransparencePropositionMissingEvaluationCommentUpdated,
  SessionTransparencePropositionMissingEvaluationUpdated,
  SessionTransparencePropositionPrioritiesUpdated,
  SessionTransparencePropositionRapporteursAffected,
  SessionTransparencePropositionsObservantsAnnoncesUpdated,
  SessionTransparenceUpdated,
  SessionTransparenceValidated,
} from '../../domain/session-transparence';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';
import { TransparencePropositionsFinder } from '../finders/transparence-propositions.finder';

import { gradeEnumToSortableTargetedGrade } from './sortable-targeted-grade';

export type LolfiSessionIngestion =
  | { isIngestable: false; reason: 'ARCHIVED' | 'DELETED' }
  | { isIngestable: true; session: SessionTransparence };

@Injectable()
export class SessionTransparenceRepository {
  private readonly logger = new Logger(SessionTransparenceRepository.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly affectationVersionFinder: AffectationVersionFinder,
    private readonly files: Files,
    private readonly transparencePropositionsFinder: TransparencePropositionsFinder,
    @Inject(forwardRef(() => RapportService))
    private readonly rapports: RapportService,
  ) {}

  @Transactional()
  async find(
    id: string,
    options: {
      formation?: FormationEnum;
      propositionIds?: Set<string>;
    } = {},
  ): Promise<SessionTransparence> {
    const session = await this.db.tx.session.findUnique({
      select: {
        archivedAt: true,
        formation: true,
        id: true,
        typeDeSaisine: true,
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, formation: options.formation, id },
    });

    if (!session) throw new NotFoundException();
    if (session.archivedAt) throw new SessionTransparenceIsArchived(id);

    // FIXME: remove once we know how to rehydrate a mtt session
    if (session.typeDeSaisine !== 'TRANSPARENCE_GDS') throw new NotFoundException();

    const propositions = await this.transparencePropositionsFinder.findSnapshots({
      propositionIds: options.propositionIds,
      sessionId: session.id,
    });

    const optionalVersion = await this.affectationVersionFinder.last({
      sessionId: id,
    });

    return SessionTransparence.from({
      formation: prismaFormationEnumToFormationEnum(session.formation),
      id,
      propositions,
      version: optionalVersion.map(({ id, status, version }) => ({
        id,
        isDraft: status === 'BROUILLON',
        version,
      })),
    });
  }

  @Transactional()
  async findByLolfiSessionId(lolfiSessionId: number): Promise<{
    [K in FormationEnum]?: LolfiSessionIngestion;
  }> {
    const sessions = await this.db.tx.sessionTransparenceGds.findMany({
      select: {
        session: { select: { archivedAt: true, deletedAt: true, formation: true, id: true } },
      } satisfies Prisma.SessionTransparenceGdsSelect,
      where: { lolfiSessionId },
    });

    if (sessions.length > 2) {
      this.logger.error(`More than 2 sessions found for lolfiSessionId: ${lolfiSessionId}`);

      throw new InternalServerErrorException();
    }

    if (sessions.length === 0) return {};

    const entries = await Promise.all(
      sessions.map(async ({ session: s }) => {
        if (s.deletedAt) return [s.formation, { isIngestable: false, reason: 'DELETED' }] as const;
        if (s.archivedAt) return [s.formation, { isIngestable: false, reason: 'ARCHIVED' }] as const;

        const session = await this.find(s.id);
        return [s.formation, { isIngestable: true, session }] as const;
      }),
    );

    return Object.fromEntries(entries);
  }

  @Transactional(Propagation.Mandatory)
  async persist(session: SessionTransparence): Promise<SessionDocInvalidation[]> {
    const invalidations: SessionDocInvalidation[] = [];
    const prioritiesByPropositionId = new Map<string, readonly PriorityEnum[]>();

    for (const message of session.messages) {
      if (message instanceof SessionTransparencePropositionRapporteursAffected) {
        await this.persistSessionTransparencePropositionRapporteursAffected(message);
      } else if (message instanceof SessionTransparencePropositionPrioritiesUpdated) {
        prioritiesByPropositionId.set(message.propositionId, message.priorities);
      } else if (message instanceof SessionTransparenceAffectationVersionPublished) {
        invalidations.push(...(await this.persistSessionTransparenceAffectationVersionPublished(message)));
      } else if (message instanceof SessionTransparenceAffectationVersionCreated) {
        await this.persistSessionTransparenceAffectationVersionCreated(message);
      } else if (message instanceof SessionTransparenceCreated) {
        await this.persistSessionTransparenceCreated(message);
      } else if (message instanceof LodamSessionTransparencePropositionsCreated) {
        await this.persistLodamSessionTransparencePropositionsCreated(message);
      } else if (message instanceof SessionTransparencePropositionsObservantsAnnoncesUpdated) {
        await this.persistSessionTransparencePropositionsObservantsAnnoncesUpdated(message);
      } else if (message instanceof SessionTransparenceAttachmentAdded) {
        await this.persistSessionTransparenceAttachmentAdded(message);
      } else if (message instanceof SessionTransparenceAttachmentRemoved) {
        await this.persistSessionTransparenceAttachmentRemoved(message);
      } else if (message instanceof SessionTransparenceAttachmentRenamed) {
        await this.persistSessionTransparenceAttachmentRenamed(message);
      } else if (message instanceof SessionTransparencePropositionAttachmentAdded) {
        await this.persistSessionTransparencePropositionAttachmentAdded(message);
      } else if (message instanceof SessionTransparencePropositionAttachmentRemoved) {
        await this.persistSessionTransparencePropositionAttachmentRemoved(message);
      } else if (message instanceof SessionTransparencePropositionAttachmentRenamed) {
        await this.persistSessionTransparencePropositionAttachmentRenamed(message);
      } else if (message instanceof SessionTransparenceUpdated) {
        invalidations.push(...(await this.persistSessionTransparenceUpdated(message)));
      } else if (message instanceof SessionTransparenceCommentWritten) {
        await this.persistSessionTransparenceCommentWritten(message);
      } else if (message instanceof SessionTransparenceIssueDefined) {
        await this.persistSessionTransparenceIssueDefined(message);
      } else if (message instanceof SessionTransparenceAuditionRequestDefined) {
        await this.persistSessionTransparenceAuditionRequestDefined(message);
      } else if (message instanceof SessionTransparenceAuditionScheduled) {
        await this.persistSessionTransparenceAuditionScheduled(message);
      } else if (message instanceof SessionTransparenceAuditionsPublished) {
        await this.persistSessionTransparenceAuditionsPublished(message);
      } else if (message instanceof SessionTransparenceAuditionUnScheduled) {
        await this.persistSessionTransparenceAuditionUnScheduled(message);
      } else if (message instanceof SessionTransparencePropositionMembreMemoWritten) {
        await this.persistSessionTransparencePropositionMembreMemoWritten(message);
      } else if (message instanceof SessionTransparencePropositionMembresDeportesUpdated) {
        invalidations.push(await this.persistSessionTransparencePropositionMembresDeportesUpdated(message));
      } else if (message instanceof SessionTransparencePropositionMissingEvaluationUpdated) {
        await this.persistSessionTransparencePropositionMissingEvaluationUpdated(message);
      } else if (message instanceof SessionTransparencePropositionMissingEvaluationCommentUpdated) {
        await this.persistSessionTransparencePropositionMissingEvaluationCommentUpdated(message);
      } else if (message instanceof SessionTransparencePropositionAlertHidden) {
        await this.persistSessionTransparencePropositionAlertHidden(message);
      } else if (message instanceof SessionTransparenceLolfiPropositionsAssociated) {
        await this.persistSessionTransparencePropositionsAssociated(message);
      } else if (message instanceof SessionTransparenceValidated) {
        await this.persistSessionTransparenceValidated(message);
      } else if (message instanceof SessionTransparenceDeleted) {
        await this.persistSessionTransparenceDeleted(message);
      } else if (message instanceof SessionTransparenceArchived) {
        await this.persistSessionTransparenceArchived(message);
      } else {
        assertNever(message);
      }
    }

    await this.persistPropositionsPriorities(session.id, prioritiesByPropositionId);

    const issuesDefined = session.messages.filter(
      (message) => message instanceof SessionTransparenceIssueDefined,
    );
    if (issuesDefined.length > 0) {
      invalidations.push({
        payload: {
          propositions: issuesDefined.map(({ comment, issue, propositionId }) => ({
            comment,
            issue,
            propositionId,
          })),
        },
        type: 'IssuePropositionsUpdated',
      });
    }

    return invalidations;
  }

  private async persistSessionTransparencePropositionRapporteursAffected(
    message: SessionTransparencePropositionRapporteursAffected,
  ) {
    const { versionId } = message;
    if (versionId) {
      const propositionIds = Array.from(
        new Set(message.affectations.map(({ propositionId }) => propositionId)),
      );

      await this.db.tx.propositionToRapporteur.deleteMany({
        where: {
          propositionId: { in: propositionIds },
          versionId,
        },
      });

      await this.db.tx.propositionToRapporteur.createMany({
        data: message.affectations.flatMap(({ rapporteurIds, propositionId }) =>
          rapporteurIds.map((userId) => ({
            propositionId,
            userId,
            versionId,
          })),
        ),
      });
    } else {
      await this.db.tx.affectationVersion.create({
        data: {
          affectations: {
            createMany: {
              data: message.affectations.flatMap(({ rapporteurIds, propositionId }) =>
                rapporteurIds.map((userId) => ({
                  propositionId,
                  userId,
                })),
              ),
            },
          },
          sessionId: message.sessionId,
        },
      });
    }
  }

  // a bulk action gives many propositions the same priorities: one write per set of priorities, not per proposition
  private async persistPropositionsPriorities(
    sessionId: string,
    prioritiesByPropositionId: ReadonlyMap<string, readonly PriorityEnum[]>,
  ) {
    const propositionsByPriorities = Map.groupBy(prioritiesByPropositionId, ([, priorities]) =>
      priorities.join(','),
    );
    for (const propositions of propositionsByPriorities.values()) {
      await this.db.tx.proposition.updateMany({
        data: { priorities: [...propositions[0]![1]] },
        where: { id: { in: propositions.map(([id]) => id) }, sessionId },
      });
    }
  }

  private async persistSessionTransparenceAffectationVersionPublished(
    message: SessionTransparenceAffectationVersionPublished,
  ): Promise<SessionDocInvalidation[]> {
    const session = await this.db.tx.session.findUnique({
      select: {
        affectationVersions: {
          select: {
            affectations: {
              select: { propositionId: true, userId: true },
            },
          },
          where: { id: message.versionId },
        },
        // TODO: remove once rapport.formation is removed
        formation: true,
        id: true,
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: message.sessionId },
    });

    if (!session) {
      this.logger.error(`tried assigning rapports to unknown session "${message.sessionId}"`);
      throw new InternalServerErrorException();
    }

    let versionId: string;
    // We can't use upsert, since `message.versionId` is nullable. It doesn't appear in prisma TS error but at runtime
    if (message.versionId) {
      const affectationVersion = await this.db.tx.affectationVersion.update({
        data: {
          auteurPublicationId: message.userId,
          datePublication: this.clock.now(),
          sessionId: message.sessionId,
          statut: 'PUBLIEE',
        },
        select: { id: true } satisfies Prisma.AffectationVersionSelect,
        where: { id: message.versionId },
      });
      versionId = affectationVersion.id;
    } else {
      const affectationVersion = await this.db.tx.affectationVersion.create({
        data: {
          auteurPublicationId: message.userId,
          datePublication: this.clock.now(),
          sessionId: message.sessionId,
          statut: 'PUBLIEE',
        },
        select: { id: true } satisfies Prisma.AffectationVersionSelect,
      });
      versionId = affectationVersion.id;
    }

    await this.rapports.internalSyncRapportsWithAffectations({
      affectations: session.affectationVersions.flatMap(({ affectations }) =>
        affectations.map(({ propositionId, userId }) => ({ propositionId, rapporteurId: userId })),
      ),
      formation: prismaFormationEnumToFormationEnum(session.formation),
      sessionId: session.id,
    });

    return [
      {
        payload: { sessionId: message.sessionId, versionId },
        type: 'SessionAffectationVersionPublished',
      } satisfies SessionDocInvalidation,
    ];
  }

  private async persistSessionTransparenceAffectationVersionCreated(
    message: SessionTransparenceAffectationVersionCreated,
  ) {
    let previousVersion: {
      affectations: { propositionId: string; userId: string }[];
      id: string;
    } | null = null;

    if (message.version.version > 1) {
      previousVersion = await this.db.tx.affectationVersion.findUnique({
        select: {
          affectations: { select: { propositionId: true, userId: true } },
          id: true,
        } satisfies Prisma.AffectationVersionSelect,
        where: {
          sessionId_version: {
            sessionId: message.sessionId,
            version: message.version.version - 1,
          },
        },
      });
    }

    await this.db.tx.session.update({
      data: {
        affectationVersions: {
          create: {
            createdBy: message.authorId,
            id: message.version.id,
            statut: 'BROUILLON',
            version: message.version.version,
          },
        },
      },
      where: { id: message.sessionId },
    });

    if (previousVersion) {
      await this.db.tx.propositionToRapporteur.createMany({
        data: previousVersion.affectations.map(({ propositionId, userId }) => ({
          propositionId,
          userId,
          versionId: message.version.id,
        })),
      });
    }
  }

  private async persistSessionTransparenceCreated(message: SessionTransparenceCreated) {
    const existingSession = await this.db.tx.session.findFirst({
      where: {
        date: message.date.toDate(),
        formation: message.formation,
        name: message.name,
      },
    });

    if (isDefined(existingSession)) {
      const { day, month, year } = message.date.toJson();
      const [paddedDay, paddedMonth] = [day, month].map((x) => x.toString().padStart(2, '0'));

      throw new ConflictException(
        `La session "T ${paddedDay}/${paddedMonth}/${year} - ${message.name}" existe déjà`,
      );
    }

    await this.db.tx.session.create({
      data: {
        date: message.date.toDate(),
        formation: message.formation,
        id: message.sessionId,
        name: message.name,
        transparenceGds: {
          create: {
            dueDate: message.dueDate?.toDate() ?? null,
            lolfiSessionId: message.lolfiSessionId,
            observationsClosingDate: message.observationClosingDate.toDate(),
            posteStartDate: message.posteStartDate?.toDate() ?? null,
          },
        },
        typeDeSaisine: message.typeDeSaisine,
      },
    });
  }

  private async persistLodamSessionTransparencePropositionsCreated(
    message: LodamSessionTransparencePropositionsCreated,
  ) {
    const session = await this.db.tx.sessionTransparenceGds.findUnique({
      select: { dueDate: true } satisfies Prisma.SessionTransparenceGdsSelect,
      where: { sessionId: message.sessionId },
    });

    await this.db.tx.$queryRawTyped(
      insertLodamPropositionsRawQuery(
        message.propositions.map((proposition) => ({
          ...proposition,
          birthDate: proposition.birthDate?.toDate() ?? null,
          lastPosteDate: proposition.lastPosteDate?.toDate() ?? null,
          lastRankingDate: proposition.lastRankingDate?.toDate() ?? null,
          sortableTargetedGrade: gradeEnumToSortableTargetedGrade(proposition.targetedGrade),
        })),
        message.sessionId,
        session?.dueDate ?? null,
      ),
    );
  }

  private async persistSessionTransparencePropositionsObservantsAnnoncesUpdated(
    message: SessionTransparencePropositionsObservantsAnnoncesUpdated,
  ) {
    for (const x of message.propositionObservantsAnnonces) {
      await this.db.tx.proposition.update({
        data: { observantsAnnonces: x.observantsAnnonces as string[] },
        where: { id: x.id },
      });
    }
  }

  private async persistSessionTransparenceAttachmentAdded(message: SessionTransparenceAttachmentAdded) {
    await this.db.tx.sessionAttachment.create({
      data: { fileId: message.file.id, sessionId: message.sessionId },
    });
  }

  private async persistSessionTransparenceAttachmentRemoved(message: SessionTransparenceAttachmentRemoved) {
    const attachment = await this.db.tx.sessionAttachment.findFirst({
      select: {
        file: { select: { id: true, name: true, path: true } },
      } satisfies Prisma.SessionAttachmentSelect,
      where: { fileId: message.fileId, sessionId: message.sessionId },
    });

    if (!attachment) return;

    await this.db.tx.sessionAttachment.delete({
      where: {
        sessionId_fileId: {
          fileId: message.fileId,
          sessionId: message.sessionId,
        },
      },
    });

    this.files.delete([{ id: attachment.file.id, path: attachment.file.path }]);
  }

  private async persistSessionTransparenceAttachmentRenamed(message: SessionTransparenceAttachmentRenamed) {
    const attachment = await this.db.tx.sessionAttachment.findUnique({
      select: { fileId: true } satisfies Prisma.SessionAttachmentSelect,
      where: { sessionId_fileId: { fileId: message.fileId, sessionId: message.sessionId } },
    });
    if (!attachment) throw new NotFoundException();

    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private async persistSessionTransparencePropositionAttachmentAdded(
    message: SessionTransparencePropositionAttachmentAdded,
  ) {
    await this.db.tx.propositionAttachment.create({
      data: { fileId: message.file.id, propositionId: message.propositionId, type: message.type },
    });
  }

  private async persistSessionTransparencePropositionAttachmentRemoved(
    message: SessionTransparencePropositionAttachmentRemoved,
  ) {
    const attachment = await this.db.tx.propositionAttachment.findFirst({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.PropositionAttachmentSelect,
      where: { fileId: message.fileId, propositionId: message.propositionId },
    });

    if (!attachment) return;

    await this.db.tx.propositionAttachment.delete({
      where: {
        primaryKey: {
          fileId: message.fileId,
          propositionId: message.propositionId,
        },
      },
    });

    this.files.delete([{ id: attachment.file.id, path: attachment.file.path }]);
  }

  private async persistSessionTransparencePropositionAttachmentRenamed(
    message: SessionTransparencePropositionAttachmentRenamed,
  ) {
    const attachment = await this.db.tx.propositionAttachment.findUnique({
      select: { fileId: true } satisfies Prisma.PropositionAttachmentSelect,
      where: { primaryKey: { fileId: message.fileId, propositionId: message.propositionId } },
    });
    if (!attachment) throw new NotFoundException();

    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private async persistSessionTransparenceUpdated(message: SessionTransparenceUpdated) {
    const invalidations: SessionDocInvalidation[] = [];
    const old = await this.db.tx.session.findUnique({
      select: { date: true } satisfies Prisma.SessionSelect,
      where: { id: message.sessionId },
    });

    if (message.data.date.toDate().getTime() !== old?.date.getTime()) {
      invalidations.push({
        payload: {
          currentDate: message.data.date.toJson(),
          previousDate: old?.date ? DateOnly.fromUtcDate(old.date).toJson() : null,
          sessionId: message.sessionId,
        },
        type: 'SessionDateUpdated',
      });
    }

    await this.db.tx.session.update({
      data: {
        date: message.data.date.toDate(),
        name: message.data.name,
        transparenceGds: {
          update: {
            dsjPresentationDate: message.data.dsjPresentationDate?.toDate() ?? null,
            dueDate: message.data.dueDate?.toDate() ?? null,
            observationsClosingDate: message.data.observationsClosingDate.toDate(),
            posteStartDate: message.data.posteStartDate?.toDate() ?? null,
          },
        },
      },
      where: { id: message.sessionId },
    });

    return invalidations;
  }

  private async persistSessionTransparenceCommentWritten(message: SessionTransparenceCommentWritten) {
    await this.db.tx.session.update({
      data: { comment: message.comment },
      where: { id: message.sessionId },
    });

    await this.db.tx.sessionCommentVersion.create({
      data: {
        comment: message.comment,
        impersonatorId: message.impersonatorId,
        sessionId: message.sessionId,
        writtenAt: this.clock.now(),
        writtenBy: message.userId,
      },
    });
  }

  private persistSessionTransparenceIssueDefined(message: SessionTransparenceIssueDefined) {
    return this.db.tx.proposition.update({
      data: { issue: message.issue, issueComment: message.comment },
      where: { id: message.propositionId },
    });
  }

  private async persistSessionTransparenceAuditionScheduled(message: SessionTransparenceAuditionScheduled) {
    const audition = {
      date: message.auditionDateTime.date.toDate(),
      time: timeOnlyToDate(message.auditionDateTime.time),
    };

    const { auditionRequested } = await this.db.tx.proposition.update({
      data: { auditionDate: audition.date, auditionTime: audition.time },
      select: { auditionRequested: true } satisfies Prisma.PropositionSelect,
      where: { id: message.propositionId, sessionId: message.sessionId },
    });
    await this.persistPropositionAuditionVersion(message, { ...audition, requested: auditionRequested });
  }

  private async persistSessionTransparenceAuditionRequestDefined(
    message: SessionTransparenceAuditionRequestDefined,
  ) {
    // no audition is left to hold once dismissed: its date goes with it, in a single version
    const [proposition] = await this.db.tx.proposition.updateManyAndReturn({
      data: message.requested
        ? { auditionRequested: true }
        : { auditionDate: null, auditionRequested: false, auditionTime: null },
      select: { auditionDate: true, auditionTime: true } satisfies Prisma.PropositionSelect,
      where: {
        OR: [{ auditionRequested: null }, { auditionRequested: !message.requested }],
        id: message.propositionId,
        sessionId: message.sessionId,
      },
    });
    if (!proposition) return;

    await this.persistPropositionAuditionVersion(message, {
      date: proposition.auditionDate,
      requested: message.requested,
      time: proposition.auditionTime,
    });
  }

  private async persistSessionTransparenceAuditionsPublished(message: SessionTransparenceAuditionsPublished) {
    await this.db.tx.auditionPublication.create({
      data: {
        impersonatorId: message.impersonatorId,
        observantAuditions: {
          createMany: {
            data: [...message.auditions.observants].map(([magistratId, audition]) => ({
              date: DateOnly.fromJson(audition.date).toDate(),
              magistratId,
              time: timeOnlyToDate(audition.time),
            })),
          },
        },
        propositionAuditions: {
          createMany: {
            data: [...message.auditions.propositions].map(([propositionId, { audition, requested }]) => ({
              date: audition ? DateOnly.fromJson(audition.date).toDate() : null,
              propositionId,
              requested,
              time: audition ? timeOnlyToDate(audition.time) : null,
            })),
          },
        },
        publishedAt: this.clock.now(),
        publishedBy: message.userId,
        sessionId: message.sessionId,
      },
    });
  }

  private async persistSessionTransparenceAuditionUnScheduled(
    message: SessionTransparenceAuditionUnScheduled,
  ) {
    const [proposition] = await this.db.tx.proposition.updateManyAndReturn({
      data: { auditionDate: null, auditionTime: null },
      select: { auditionRequested: true } satisfies Prisma.PropositionSelect,
      where: { auditionDate: { not: null }, id: message.propositionId, sessionId: message.sessionId },
    });
    if (!proposition) return;

    await this.persistPropositionAuditionVersion(message, {
      date: null,
      requested: proposition.auditionRequested,
      time: null,
    });
  }

  private persistPropositionAuditionVersion(
    message: { impersonatorId: string | null; propositionId: string; userId: string },
    audition: { date: Date | null; requested: boolean | null; time: Date | null },
  ) {
    return this.db.tx.propositionAuditionVersion.create({
      data: {
        ...audition,
        impersonatorId: message.impersonatorId,
        propositionId: message.propositionId,
        writtenAt: this.clock.now(),
        writtenBy: message.userId,
      },
    });
  }

  private async persistSessionTransparencePropositionMembreMemoWritten(
    message: SessionTransparencePropositionMembreMemoWritten,
  ) {
    const { memo, propositionId, userId } = message;
    if (memo === null) {
      await this.db.tx.membreMemo.deleteMany({ where: { propositionId, userId } });
      return;
    }

    await this.db.tx.membreMemo.upsert({
      create: { memo, propositionId, userId },
      update: { memo },
      where: { primaryKey: { propositionId, userId } },
    });
  }

  private async persistSessionTransparencePropositionMembresDeportesUpdated(
    message: SessionTransparencePropositionMembresDeportesUpdated,
  ): Promise<SessionDocInvalidation> {
    await this.db.tx.membreDeporte.deleteMany({
      where: {
        OR: message.changes.map(({ propositionId, removedMembreIds }) => ({
          propositionId,
          userId: { in: [...removedMembreIds] },
        })),
      },
    });
    await this.db.tx.membreDeporte.createMany({
      data: message.changes.flatMap(({ addedMembreIds, propositionId }) =>
        addedMembreIds.map((userId) => ({ propositionId, userId })),
      ),
      skipDuplicates: true,
    });

    const changedAt = this.clock.now();
    await this.db.tx.membreDeporteChange.createMany({
      data: message.changes.flatMap(({ addedMembreIds, propositionId, removedMembreIds }) => [
        ...addedMembreIds.map((userId) => ({
          action: 'ADDED' as const,
          changedAt,
          changedBy: message.authorId,
          propositionId,
          userId,
        })),
        ...removedMembreIds.map((userId) => ({
          action: 'REMOVED' as const,
          changedAt,
          changedBy: message.authorId,
          propositionId,
          userId,
        })),
      ]),
    });

    return {
      payload: {
        propositionIds: message.changes.map(({ propositionId }) => propositionId),
        sessionId: message.sessionId,
      },
      type: 'PropositionsDeportsUpdated',
    };
  }

  private async persistSessionTransparencePropositionMissingEvaluationUpdated(
    message: SessionTransparencePropositionMissingEvaluationUpdated,
  ) {
    await this.db.tx.proposition.update({
      data: { missingEvaluation: message.missingEvaluation },
      where: { id: message.propositionId, sessionId: message.sessionId },
    });
  }

  private async persistSessionTransparencePropositionMissingEvaluationCommentUpdated(
    message: SessionTransparencePropositionMissingEvaluationCommentUpdated,
  ) {
    await this.db.tx.proposition.update({
      data: { missingEvaluationComment: message.comment },
      where: { id: message.propositionId, sessionId: message.sessionId },
    });
  }

  private async persistSessionTransparencePropositionAlertHidden(
    message: SessionTransparencePropositionAlertHidden,
  ) {
    await this.db.tx.proposition.update({
      data: { alertHidden: true },
      where: { id: message.propositionId, sessionId: message.sessionId },
    });
  }

  private async persistSessionTransparencePropositionsAssociated(
    message: SessionTransparenceLolfiPropositionsAssociated,
  ) {
    const session = await this.db.tx.sessionTransparenceGds.findFirst({
      select: { dueDate: true } satisfies Prisma.SessionTransparenceGdsSelect,
      where: { sessionId: message.sessionId },
    });

    if (!session) {
      this.logger.error(`Tried reading due date from unknown session: ${message.sessionId}`);
      throw new InternalServerErrorException();
    }

    for (const proposition of message.propositions) {
      if (proposition.priorities.length) {
        const statement = proposition.priorities.reduce(
          (sql, priority) => Prisma.sql`ARRAY_REMOVE(${sql}, ${priority}::nominations_context.priorite_enum)`,
          Prisma.sql`"priorities"`,
        );

        await this.db.tx.$executeRaw`
          UPDATE "nominations_context"."proposition"
          SET "priorities" = ${statement}
          WHERE (
            "session_id" = ${message.sessionId}::UUID
            AND "number" = ${proposition.propositionNumber}::INT
          )
        `;
      }

      await this.db.tx.proposition.upsert({
        create: {
          biography: proposition.biography,
          birthDate: proposition.birthDate?.toDate(),
          currentPoste: proposition.currentPoste,
          detectedJuridictionId: proposition.detectedJuridictionId,
          detectedMagistratId: proposition.detectedMagistratId,
          detectedTargetedFonctionId: proposition.detectedTargetedFonctionId,
          detectedTargetedPosteId: proposition.detectedTargetedPosteId,
          dueDate: session.dueDate,
          externalId: proposition.externalId,
          grade: proposition.grade,
          id: makeId('LolfiPropositionId'),
          lastPosteDate: proposition.lastPosteDate?.toDate(),
          lastRankingDate: proposition.lastRankingDate?.toDate(),
          name: proposition.name,
          number: proposition.propositionNumber,
          priorities: proposition.priorities,
          rank: proposition.rank,
          sessionId: message.sessionId,
          sortableTargetedGrade: proposition.sortableTargetedGrade,
          targetedGrade: proposition.targetedGrade,
          targetedPoste: proposition.targetedPoste,
        },
        update: {
          biography: proposition.biography,
          birthDate: proposition.birthDate?.toDate(),
          currentPoste: proposition.currentPoste,
          detectedJuridictionId: proposition.detectedJuridictionId,
          detectedMagistratId: proposition.detectedMagistratId,
          detectedTargetedFonctionId: proposition.detectedTargetedFonctionId,
          detectedTargetedPosteId: proposition.detectedTargetedPosteId,
          dueDate: session.dueDate,
          grade: proposition.grade,
          lastPosteDate: proposition.lastPosteDate?.toDate(),
          lastRankingDate: proposition.lastRankingDate?.toDate(),
          name: proposition.name,
          number: proposition.propositionNumber,
          priorities: { push: proposition.priorities },
          rank: proposition.rank,
          sortableTargetedGrade: proposition.sortableTargetedGrade,
          targetedGrade: proposition.targetedGrade,
          targetedPoste: proposition.targetedPoste,
        },
        where: {
          sessionExternalId: {
            externalId: proposition.externalId,
            sessionId: message.sessionId,
          },
        },
      });
    }
  }

  private async persistSessionTransparenceValidated(message: SessionTransparenceValidated) {
    await this.db.tx.session.update({
      data: {
        validatedAt: this.clock.now(),
        validatedBy: message.userId,
      },
      where: { id: message.sessionId },
    });
  }

  private async persistSessionTransparenceDeleted(message: SessionTransparenceDeleted) {
    await this.db.tx.session.update({
      data: { deletedAt: this.clock.now(), deletedBy: message.userId },
      where: { id: message.id },
    });
  }

  private async persistSessionTransparenceArchived(message: SessionTransparenceArchived) {
    await this.db.tx.session.update({
      data: { archivedAt: this.clock.now(), archivedBy: message.userId },
      where: { id: message.sessionId },
    });
  }
}
