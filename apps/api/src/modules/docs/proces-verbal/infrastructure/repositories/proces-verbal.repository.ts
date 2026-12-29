import { Propagation, Transactional } from '@nestjs-cls/transactional';
import {
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
  PrismaDocsFileOutcomeEnum,
  PrismaProcesVerbalNoteOutdatedByEnum,
  PrismaProcesVerbalNoteStatusEnum,
} from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { assertIsDefined, isDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlyToDate } from '../../../../../utils/time-only';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import {
  currentNamesOf,
  namedMembresOf,
  parseNamedMembres,
} from '../../../shared/infrastructure/named-membres';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import {
  ProcesVerbal,
  ProcesVerbalConclusionEdited,
  ProcesVerbalConclusionReset,
  ProcesVerbalCreated,
  ProcesVerbalDeleted,
  ProcesVerbalFileNoteDeleted,
  ProcesVerbalFileNoteEdited,
  ProcesVerbalFileNoteReset,
  ProcesVerbalFileReset,
  ProcesVerbalIntroEdited,
  ProcesVerbalIntroReset,
  ProcesVerbalDraftDiscarded,
  ProcesVerbalDraftEdited,
  ProcesVerbalDraftOpened,
  ProcesVerbalDraftUpdatedBySystem,
  ProcesVerbalInvalidated,
  ProcesVerbalSectionIntroEdited,
  ProcesVerbalSectionIntroReset,
  ProcesVerbalSectionTitleEdited,
  ProcesVerbalSectionTitleReset,
  ProcesVerbalSkippedUpdateSettled,
  ProcesVerbalUpdated,
  ProcesVerbalUpdateSkipped,
  ProcesVerbalValidated,
} from '../../domain/proces-verbal';
import { ProcesVerbalMembre } from '../../domain/proces-verbal-membre';
import { ProcesVerbalMembresList } from '../../domain/proces-verbal-membre-list';
import { ProcesVerbalOrdreDuJour } from '../../domain/proces-verbal-ordre-du-jour';
import { ProcesVerbalSessionMeeting } from '../../domain/proces-verbal-session-meeting';
import { ProcesVerbalSnapshot } from '../../domain/snapshot/proces-verbal-snapshot';
import { ProcesVerbalSnapshotFile } from '../../domain/snapshot/proces-verbal-snapshot-file';
import { ProcesVerbalSnapshotMeta } from '../../domain/snapshot/proces-verbal-snapshot-meta';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { RECORDED_PRINT, recordedPrint } from '../recorded-print';
import { RECORDED_SIGNATORIES, recordedSignatories } from '../recorded-signatories';

@Injectable()
export class ProcesVerbalRepository {
  private readonly logger = new Logger(ProcesVerbalRepository.name);
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly nominationFilesFinder: DocsNominationFilesFinder,
    private readonly files: Files,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async find(query: { actorId: string | null; id: string }): Promise<ProcesVerbal> {
    const versionId = await this.procesVerbalVersionFinder.latest({ procesVerbalId: query.id });
    const version = await this.db.tx.procesVerbalVersion.findUnique({
      select: {
        ...RECORDED_SIGNATORIES,
        conclusionHtml: true,
        hasRenunciation: true,
        introHtml: true,
        justiceDepartmentContactId: true,
        membres: {
          select: {
            firstName: true,
            gender: true,
            id: true,
            isAbsent: true,
            lastName: true,
            membreId: true,
            sort: true,
            titre: true,
          },
        },
        pdfId: true,
        procesVerbal: {
          select: {
            id: true,
            ordreDuJour: {
              select: {
                formation: true,
                id: true,
                procesVerbalId: true,
                sessionId: true,
                versions: {
                  orderBy: { version: 'desc' },
                  select: { date: true, status: true },
                  take: 2,
                },
              },
            },
          },
        },
        sessionMeetingDate: true,
        sessionMeetingEndingTime: true,
        sessionMeetingStartingTime: true,
        validatedAt: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { id: versionId },
    });

    if (!version) throw new NotFoundException();
    const procesVerbal = { ...version, ...version.procesVerbal };

    const procesVerbalId = makeId('ProcesVerbalId', procesVerbal.id);
    const rawOrdreDuJour = assertIsDefined(
      procesVerbal.ordreDuJour,
      `Procès-verbal "${query.id}" has no ordre du jour`,
    );
    // the procès-verbal speaks of the ordre du jour as it was validated, and of its draft only while the ordre du jour
    // has never been validated, which is the one case where nothing else exists to speak of
    const ordreDuJourDate = assertIsDefined(
      ordreDuJourContentOf(rawOrdreDuJour.versions)?.date,
      `Procès-verbal "${query.id}" has no ordre du jour version`,
    );

    const { date } = await this.sessions.internalGetSession({ sessionId: rawOrdreDuJour.sessionId });

    const ordreDuJour = ProcesVerbalOrdreDuJour.from({
      ignoreProcesVerbalId: procesVerbalId,
      ordreDuJour: {
        date: DateOnly.fromUtcDate(ordreDuJourDate),
        formation: prismaFormationEnumToFormationEnum(rawOrdreDuJour.formation),
        id: rawOrdreDuJour.id,
        procesVerbalId: rawOrdreDuJour.procesVerbalId,
        session: { date, id: rawOrdreDuJour.sessionId },
      },
    });

    const membres = ProcesVerbalMembresList.from(
      procesVerbal.membres.map((membre) =>
        ProcesVerbalMembre.recorded({ ...membre, gender: prismaGenderEnumToGenderEnum(membre.gender) }),
      ),
    );

    const { presidentDeSeance, secretaireDeSeance } = recordedSignatories(procesVerbal);

    const files = await this.findProcesVerbalFiles({ id: query.id });

    const sessionMeeting = ProcesVerbalSessionMeeting.from({
      date: DateOnly.fromUtcDate(procesVerbal.sessionMeetingDate),
      endTime: dateToTimeOnly(procesVerbal.sessionMeetingEndingTime),
      startTime: dateToTimeOnly(procesVerbal.sessionMeetingStartingTime),
    });

    // what the validated version prints, which a draft opened on it copies until it is rendered again
    const published = await this.db.tx.procesVerbalVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { ...RECORDED_PRINT } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: query.id, status: 'VALIDATED' },
    });
    const printed = published && recordedPrint(published);

    const snapshot = ProcesVerbalSnapshot.from({
      files,
      hasRenunciation: procesVerbal.hasRenunciation,
      justiceDepartmentContactId: procesVerbal.justiceDepartmentContactId,
      manuallyEditedPart: {
        conclusion: isDefined(procesVerbal.conclusionHtml?.trim() || undefined),
        intro: isDefined(procesVerbal.introHtml?.trim() || undefined),
      },
      membres,
      ordreDuJour,
      presidentDeSeance,
      printedDates: printed && { ordreDuJour: printed.ordreDuJourDate, session: printed.sessionDate },
      secretaireDeSeance,
      sessionMeeting,
    });

    const isValidated = isDefined(procesVerbal.validatedAt);
    // only a validated procès-verbal can open a draft, which starts from the names of today
    const currentNames = isValidated
      ? currentNamesOf(
          (
            await this.nominationFilesFinder.find({
              ids: [...files.keys()],
              sessionId: rawOrdreDuJour.sessionId,
            })
          ).items,
        )
      : undefined;

    return ProcesVerbal.from({
      actorId: query.actorId ?? null,
      currentNames,
      id: procesVerbalId,
      isDocumentStored: isDefined(procesVerbal.pdfId),
      isValidated,
      snapshot: snapshot,
    });
  }

  /**
   * Streaming the files to compute their projected version as {@link PlainProcesVerbalSnapshotFile}.
   *
   * This is intended as a memory-efficient process, since we don't need the whole object.
   * Especially `editedHtml` which is potentially large)
   */
  private async findProcesVerbalFiles(query: { id: string }): Promise<Map<string, ProcesVerbalSnapshotFile>> {
    const map = new Map<string, ProcesVerbalSnapshotFile>();
    let cursor: bigint | undefined = undefined;

    do {
      const files: {
        htmlEdited: string | null;
        htmlFromOrdreDuJour: boolean;
        id: bigint;
        membresDeportes: Prisma.JsonValue;
        nominationFileId: string | null;
        note: string | null;
        noteOutdatedBy: PrismaProcesVerbalNoteOutdatedByEnum | null;
        noteStatus: PrismaProcesVerbalNoteStatusEnum;
        outcome: PrismaDocsFileOutcomeEnum;
        outcomeComment: string | null;
        rapporteurs: Prisma.JsonValue;
      }[] = await this.db.tx.procesVerbalNominationFile.findMany({
        cursor: isDefined(cursor) ? { id: cursor } : undefined,
        orderBy: { id: 'asc' },
        select: {
          htmlEdited: true,
          htmlFromOrdreDuJour: true,
          id: true,
          membresDeportes: true,
          nominationFileId: true,
          note: true,
          noteOutdatedBy: true,
          noteStatus: true,
          outcome: true,
          outcomeComment: true,
          rapporteurs: true,
        } satisfies Prisma.ProcesVerbalNominationFileSelect,
        skip: isDefined(cursor) ? 1 : 0,
        take: 25,
        where: { versionId: await this.procesVerbalVersionFinder.latest({ procesVerbalId: query.id }) },
      });

      cursor = files.at(-1)?.id;

      for (const file of files) {
        if (!file.nominationFileId) continue;

        map.set(
          file.nominationFileId,
          ProcesVerbalSnapshotFile.from({
            // a sentence taken from the ordre du jour is the ordre du jour's to keep up to date, not the procès-verbal's
            hasManuallyEditedHtml: !file.htmlFromOrdreDuJour && (file.htmlEdited ?? '').trim().length > 0,
            membresDeportes: parseNamedMembres(file.membresDeportes),
            nominationFileId: file.nominationFileId,
            note: { html: file.note, outdatedBy: file.noteOutdatedBy, status: file.noteStatus },
            outcome: { comment: file.outcomeComment, value: file.outcome },
            rapporteurs: parseNamedMembres(file.rapporteurs),
          }),
        );
      }
    } while (isDefined(cursor));

    return map;
  }

  @Transactional(Propagation.Mandatory)
  async persist(procesVerbal: ProcesVerbal): Promise<void> {
    for (const message of procesVerbal.messages) {
      if (message instanceof ProcesVerbalCreated) {
        await this.persistProcesVerbalCreated(message);
      } else if (message instanceof ProcesVerbalUpdated) {
        await this.persistProcesVerbalUpdated(message);
      } else if (message instanceof ProcesVerbalDeleted) {
        await this.persistProcesVerbalDeleted(message);
      } else if (message instanceof ProcesVerbalIntroEdited) {
        await this.persistProcesVerbalIntroEdited(message);
      } else if (message instanceof ProcesVerbalIntroReset) {
        await this.persistProcesVerbalIntroReset(message);
      } else if (message instanceof ProcesVerbalConclusionEdited) {
        await this.persistProcesVerbalConclusionEdited(message);
      } else if (message instanceof ProcesVerbalConclusionReset) {
        await this.persistProcesVerbalConclusionReset(message);
      } else if (message instanceof ProcesVerbalFileReset) {
        await this.persistProcesVerbalFileReset(message);
      } else if (message instanceof ProcesVerbalFileNoteEdited) {
        await this.persistProcesVerbalFileNoteEdited(message);
      } else if (message instanceof ProcesVerbalFileNoteDeleted) {
        await this.persistProcesVerbalFileNoteDeleted(message);
      } else if (message instanceof ProcesVerbalFileNoteReset) {
        await this.persistProcesVerbalFileNoteReset(message);
      } else if (message instanceof ProcesVerbalSectionTitleEdited) {
        await this.persistProcesVerbalSectionTitleEdited(message);
      } else if (message instanceof ProcesVerbalSectionTitleReset) {
        await this.persistProcesVerbalSectionTitleReset(message);
      } else if (message instanceof ProcesVerbalSectionIntroEdited) {
        await this.persistProcesVerbalSectionIntroEdited(message);
      } else if (message instanceof ProcesVerbalSectionIntroReset) {
        await this.persistProcesVerbalSectionIntroReset(message);
      } else if (message instanceof ProcesVerbalValidated) {
        await this.persistProcesVerbalValidated(message);
      } else if (message instanceof ProcesVerbalInvalidated) {
        await this.persistProcesVerbalInvalidated(message);
      } else if (message instanceof ProcesVerbalDraftOpened) {
        await this.persistProcesVerbalDraftOpened(message);
      } else if (message instanceof ProcesVerbalDraftDiscarded) {
        await this.persistProcesVerbalDraftDiscarded(message);
      } else if (message instanceof ProcesVerbalDraftEdited) {
        await this.persistProcesVerbalDraftEdited(message);
      } else if (message instanceof ProcesVerbalDraftUpdatedBySystem) {
        await this.persistProcesVerbalDraftUpdatedBySystem(message);
      } else if (message instanceof ProcesVerbalUpdateSkipped) {
        await this.persistProcesVerbalUpdateSkipped(message);
      } else if (message instanceof ProcesVerbalSkippedUpdateSettled) {
        await this.persistProcesVerbalSkippedUpdateSettled(message);
      } else {
        assertNever(message);
      }
    }
  }

  private async persistProcesVerbalCreated(message: ProcesVerbalCreated) {
    const justiceContact = await this.resolveJusticeContact(message.snapshot.meta.justiceDepartmentContactId);
    const nominationFiles = await this.resolveOrdreDuJourNominationFiles(message);

    await this.db.tx.procesVerbal.create({
      data: {
        authorId: message.authorId,
        id: message.id,
        ordreDuJour: { connect: { id: message.snapshot.meta.ordreDuJour.id } },
        versions: {
          create: {
            ...this.versionContent({ justiceContact, snapshot: message.snapshot.meta }),
            createdBy: message.authorId,
            id: makeId('ProcesVerbalVersionId'),
            membres: { createMany: { data: this.membreData(message.snapshot.meta) } },
            nominationFiles: { createMany: { data: nominationFiles } },
            version: 1,
          },
        },
      },
    });
  }

  private async persistProcesVerbalUpdated(message: ProcesVerbalUpdated) {
    const justiceContact = await this.resolveJusticeContact(message.snapshot.justiceDepartmentContactId);
    const versionId = await this.procesVerbalVersionFinder.latest({ procesVerbalId: message.id });

    await this.db.tx.procesVerbalMembre.deleteMany({ where: { versionId } });
    await this.db.tx.procesVerbalVersion.update({
      data: {
        ...this.versionContent({ justiceContact, snapshot: message.snapshot }),
        membres: { createMany: { data: this.membreData(message.snapshot) } },
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalInvalidated(message: ProcesVerbalInvalidated) {
    const filesToCreate = message.diff.files
      .filter((file) => file.action === 'create')
      .map((file) => file.nominationFileId);

    if (filesToCreate.length > 0) {
      const self = await this.db.tx.procesVerbal.findUniqueOrThrow({
        select: {
          ordreDuJour: {
            select: {
              sessionId: true,
              versions: {
                ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
                select: {
                  nominationFiles: {
                    select: {
                      htmlEdited: true,
                      htmlEditedAt: true,
                      htmlEditedBy: true,
                      nominationFileId: true,
                    },
                    where: { htmlEdited: { not: null }, nominationFileId: { in: filesToCreate } },
                  },
                  status: true,
                },
              },
            },
          },
        } satisfies Prisma.ProcesVerbalSelect,
        where: { id: message.procesVerbalId },
      });
      const rawOrdreDuJour = assertIsDefined(self.ordreDuJour);
      const { sessionId } = rawOrdreDuJour;
      const versionId = await this.procesVerbalVersionFinder.latest(message);
      const files = await this.resolveNominationFiles({
        ids: filesToCreate,
        // a file joining the procès-verbal late takes the ordre du jour block as it stands, like the others did
        ordreDuJourEditions: new Map(
          ordreDuJourContentOf(rawOrdreDuJour.versions)?.nominationFiles.flatMap((file) =>
            file.nominationFileId && file.htmlEdited
              ? [
                  [
                    file.nominationFileId,
                    { at: file.htmlEditedAt, by: file.htmlEditedBy, html: file.htmlEdited },
                  ] as const,
                ]
              : [],
          ) ?? [],
        ),
        sessionId,
      });

      await this.db.tx.procesVerbalNominationFile.createMany({
        data: files.map((file) => ({ ...file, versionId })),
      });
    }

    const editedVersionId = await this.procesVerbalVersionFinder.latest(message);

    const filesToUpdate = message.diff.files.filter(
      (file): file is typeof file & { action: 'outdate' | 'rename' | 'update' } =>
        file.action === 'outdate' || file.action === 'rename' || file.action === 'update',
    );
    // the snapshot was read before the draft was opened, so its row ids name the version being
    // replaced: the proposition is what the write follows from one version to the next
    for (const file of filesToUpdate) {
      await this.db.tx.procesVerbalNominationFile.updateMany({
        data: {
          htmlOutdated: file.action === 'rename' ? undefined : file.action === 'outdate',
          outcome: file.outcome,
          outcomeComment: file.outcomeComment,
          rapporteurs: file.rapporteurs && [...file.rapporteurs],
        },
        where: { nominationFileId: file.nominationFileId, versionId: editedVersionId },
      });
    }

    for (const file of message.diff.files) {
      if (file.action !== 'updateDeports') continue;

      await this.db.tx.procesVerbalNominationFile.updateMany({
        data: {
          membresDeportes: [...file.membresDeportes],
          noteOutdatedBy:
            file.note === 'outdate' ? file.outdatedBy : file.note === 'generate' ? null : undefined,
          noteStatus: file.note === 'generate' ? 'GENERATED' : undefined,
        },
        where: { nominationFileId: file.nominationFileId, versionId: editedVersionId },
      });
    }

    const filesToDelete = message.diff.files
      .filter((file) => file.action === 'delete')
      .map((file) => file.nominationFileId);

    if (filesToDelete.length > 0) {
      await this.db.tx.procesVerbalNominationFile.deleteMany({
        where: { nominationFileId: { in: filesToDelete }, versionId: editedVersionId },
      });
    }

    await this.db.tx.procesVerbalVersion.update({
      data: {
        conclusionOutdated: message.diff.conclusion === 'OUTDATED' ? true : undefined,
        introOutdated: message.diff.intro === 'OUTDATED' ? true : undefined,
      },
      where: { id: editedVersionId },
    });

    if (message.changesDocument) await this.recomputeState(editedVersionId);
  }

  private async resolveJusticeContact(
    justiceDepartmentContactId: bigint,
  ): Promise<{ id: bigint; name: string }> {
    const justiceContact = await this.db.tx.justiceDepartmentContact.findUnique({
      select: { id: true, name: true } satisfies Prisma.JusticeDepartmentContactSelect,
      where: { id: justiceDepartmentContactId },
    });

    if (!justiceContact) {
      this.logger.error(`Unknown justice contact "${justiceDepartmentContactId}"`);
      throw new InternalServerErrorException();
    }

    if (!justiceContact.name.trim()) {
      this.logger.error(`justice contact "${justiceDepartmentContactId}" name is empty`);
      throw new InternalServerErrorException();
    }

    return justiceContact;
  }

  private async resolveOrdreDuJourNominationFiles(
    message: ProcesVerbalCreated | ProcesVerbalUpdated,
  ): Promise<Prisma.ProcesVerbalNominationFileUncheckedCreateWithoutVersionInput[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findUnique({
      select: {
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            nominationFiles: {
              select: { htmlEdited: true, htmlEditedAt: true, htmlEditedBy: true, nominationFileId: true },
              where: { nominationFileId: { not: null } },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: {
        id:
          message instanceof ProcesVerbalCreated
            ? message.snapshot.meta.ordreDuJour.id
            : message.snapshot.ordreDuJour.id,
      },
    });

    if (!ordreDuJour) return [];

    const published = ordreDuJourContentOf(ordreDuJour.versions);
    if (!published) return [];

    // the two documents write the very same sentence for a file, so a block the ordre du jour carries by
    // hand is taken as is. From then on the procès-verbal owns its copy: later ordre du jour editions leave it be.
    const ordreDuJourEditions = new Map(
      published.nominationFiles.flatMap((file) =>
        file.nominationFileId && file.htmlEdited
          ? [
              [
                file.nominationFileId,
                { at: file.htmlEditedAt, by: file.htmlEditedBy, html: file.htmlEdited },
              ] as const,
            ]
          : [],
      ),
    );

    return this.resolveNominationFiles({
      ids: published.nominationFiles.flatMap((file) =>
        file.nominationFileId ? [file.nominationFileId] : [],
      ),
      ordreDuJourEditions,
      sessionId: ordreDuJour.sessionId,
    });
  }

  private async resolveNominationFiles(query: {
    ids: readonly string[];
    ordreDuJourEditions?: ReadonlyMap<string, { at: Date | null; by: string | null; html: string }>;
    sessionId: string;
  }) {
    const { items } = await this.nominationFilesFinder.find({
      ids: query.ids,
      sessionId: query.sessionId,
    });

    return items
      .filter((file) => ProcesVerbalRepository.hasOutcome(file))
      .map((f) => {
        const fromOrdreDuJour = query.ordreDuJourEditions?.get(f.id);

        return {
          grade: f.magistrat.position.grade,
          htmlEdited: fromOrdreDuJour?.html ?? null,
          htmlEditedAt: fromOrdreDuJour?.at ?? null,
          htmlEditedBy: fromOrdreDuJour?.by ?? null,
          htmlFromOrdreDuJour: isDefined(fromOrdreDuJour),
          membresDeportes: namedMembresOf(f.membresDeportes),
          name: f.magistrat.name,
          nominationFileId: f.id,
          number: f.number,
          outcome: f.outcome.value,
          outcomeComment: f.outcome.comment,
          position: f.magistrat.position.label,
          rapporteurs: namedMembresOf(f.rapporteurs),
          targetedGrade: f.targetPosition.grade,
          targetedPosition: f.targetPosition.label,
        };
      });
  }

  private versionContent(props: {
    justiceContact: { id: bigint; name: string };
    snapshot: ProcesVerbalSnapshotMeta;
  }) {
    const { justiceContact, snapshot } = props;

    return {
      hasRenunciation: snapshot.hasRenunciation,
      justiceDepartmentContactId: justiceContact.id,
      justiceDepartmentContactName: justiceContact.name,
      presidentDeSeanceFirstName: snapshot.presidentDeSeance.firstName,
      presidentDeSeanceFonctionAuCsm: snapshot.presidentDeSeance.fonctionAuCsm,
      presidentDeSeanceGender: snapshot.presidentDeSeance.gender,
      presidentDeSeanceId: snapshot.presidentDeSeance.id,
      presidentDeSeanceLastName: snapshot.presidentDeSeance.lastName,
      presidentDeSeanceTitre: snapshot.presidentDeSeance.titre,
      secretaireDeSeanceFirstName: snapshot.secretaireDeSeance.firstName,
      secretaireDeSeanceFonctionAuCsm: snapshot.secretaireDeSeance.fonctionAuCsm,
      secretaireDeSeanceGender: snapshot.secretaireDeSeance.gender,
      secretaireDeSeanceId: snapshot.secretaireDeSeance.id,
      secretaireDeSeanceLastName: snapshot.secretaireDeSeance.lastName,
      secretaireDeSeanceTitre: snapshot.secretaireDeSeance.titre,
      sessionMeetingDate: snapshot.sessionMeeting.date.toDate(),
      sessionMeetingEndingTime: timeOnlyToDate(snapshot.sessionMeeting.end),
      sessionMeetingStartingTime: timeOnlyToDate(snapshot.sessionMeeting.start),
    };
  }

  private membreData(snapshot: {
    membres: ProcesVerbalMembresList;
  }): Prisma.ProcesVerbalMembreCreateManyVersionInput[] {
    return snapshot.membres.map((m) => ({
      firstName: m.firstName,
      gender: m.gender,
      isAbsent: m.isAbsent,
      lastName: m.lastName,
      membreId: m.id,
      sort: m.sort,
      titre: m.titre,
    }));
  }

  private async persistProcesVerbalIntroEdited(message: ProcesVerbalIntroEdited) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalVersion.update({
      data: {
        introHtml: message.html,
        introOutdated: message.outdated,
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalIntroReset(message: ProcesVerbalIntroReset) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalVersion.update({
      data: { introHtml: null, introOutdated: false },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalConclusionEdited(message: ProcesVerbalConclusionEdited) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalVersion.update({
      data: {
        conclusionHtml: message.html,
        conclusionOutdated: message.outdated,
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalConclusionReset(message: ProcesVerbalConclusionReset) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalVersion.update({
      data: { conclusionHtml: null, conclusionOutdated: false },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  /** a block is given back to the ordre du jour's sentence when the ordre du jour wrote one, not to the template */
  private async persistProcesVerbalFileReset(message: ProcesVerbalFileReset) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    const proposal = await this.ordreDuJourProposalOf(message);

    await this.db.tx.procesVerbalNominationFile.updateMany({
      data: {
        htmlEdited: proposal?.html ?? null,
        htmlEditedAt: proposal?.at ?? null,
        htmlEditedBy: proposal?.by ?? null,
        htmlFromOrdreDuJour: isDefined(proposal),
        htmlOutdated: false,
      },
      where: { nominationFileId: message.nominationFileId, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalFileNoteEdited(message: ProcesVerbalFileNoteEdited) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalNominationFile.updateMany({
      data: {
        note: message.html,
        noteEditedAt: this.clock.now(),
        noteEditedBy: message.authorId,
        noteOutdatedBy: null,
        noteStatus: 'EDITED',
      },
      where: { nominationFileId: message.nominationFileId, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalFileNoteDeleted(message: ProcesVerbalFileNoteDeleted) {
    await this.emptyFileNote(message);
  }

  private async persistProcesVerbalFileNoteReset(message: ProcesVerbalFileNoteReset) {
    const { nominationFileId, procesVerbalId } = message;
    await this.emptyFileNote({ nominationFileId, procesVerbalId, status: 'GENERATED' });
  }

  private async emptyFileNote(message: {
    nominationFileId: string;
    procesVerbalId: string;
    status: PrismaProcesVerbalNoteStatusEnum;
  }) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalNominationFile.updateMany({
      data: {
        note: null,
        noteEditedAt: null,
        noteEditedBy: null,
        noteOutdatedBy: null,
        noteStatus: message.status,
      },
      where: { nominationFileId: message.nominationFileId, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async ordreDuJourProposalOf(
    message: ProcesVerbalFileReset,
  ): Promise<{ at: Date | null; by: string | null; html: string } | undefined> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      select: {
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            nominationFiles: {
              select: { htmlEdited: true, htmlEditedAt: true, htmlEditedBy: true },
              where: { htmlEdited: { not: null }, nominationFileId: message.nominationFileId },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { procesVerbalId: message.procesVerbalId.toString() },
    });

    const file = ordreDuJourContentOf(ordreDuJour?.versions ?? [])?.nominationFiles[0];
    return file?.htmlEdited
      ? { at: file.htmlEditedAt, by: file.htmlEditedBy, html: file.htmlEdited }
      : undefined;
  }

  private async persistProcesVerbalSectionTitleEdited(message: ProcesVerbalSectionTitleEdited) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalSectionTitle.upsert({
      create: { outcome: message.outcome, title: message.text, versionId },
      update: { title: message.text },
      where: { primaryKey: { outcome: message.outcome, versionId } },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalSectionTitleReset(message: ProcesVerbalSectionTitleReset) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalSectionTitle.deleteMany({
      where: { outcome: message.outcome, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalSectionIntroEdited(message: ProcesVerbalSectionIntroEdited) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalSectionIntro.upsert({
      create: { html: message.html, outcome: message.outcome, versionId },
      update: { html: message.html },
      where: { primaryKey: { outcome: message.outcome, versionId } },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalSectionIntroReset(message: ProcesVerbalSectionIntroReset) {
    const versionId = await this.procesVerbalVersionFinder.latest(message);
    await this.db.tx.procesVerbalSectionIntro.deleteMany({
      where: { outcome: message.outcome, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistProcesVerbalValidated(message: ProcesVerbalValidated) {
    const versions = await this.db.tx.procesVerbalVersion.findMany({
      orderBy: { version: 'desc' },
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
        status: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: message.procesVerbalId },
    });

    const [draft, ...superseded] = versions;
    if (!draft || draft.status === 'VALIDATED') throw new NotFoundException();

    await this.recordPrintedNames(draft.id);
    await this.db.tx.procesVerbalVersion.update({
      data: { status: 'VALIDATED', validatedAt: message.validatedAt, validatedBy: message.validatedBy },
      where: { id: draft.id },
    });

    // the business asked for no history: validating drops the version it replaces
    await this.discardVersions(superseded);
  }

  /**
   * a draft prints everyone as their account stands today, and a validated procès-verbal never changes:
   * the copy takes what its PDF prints, for the screen to tell the same
   */
  private async recordPrintedNames(versionId: string): Promise<void> {
    const signatory = {
      firstName: true,
      fonctionAuCsm: true,
      gender: true,
      lastName: true,
      titre: true,
    } as const;
    const version = await this.db.tx.procesVerbalVersion.findUniqueOrThrow({
      select: {
        membres: { omit: { id: true, versionId: true } },
        presidentDeSeance: { select: signatory },
        secretaireDeSeance: { select: signatory },
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { id: versionId },
    });
    const { presidentDeSeance, membres, secretaireDeSeance } = version;

    await this.db.tx.procesVerbalVersion.update({
      data: {
        ...(presidentDeSeance && {
          presidentDeSeanceFirstName: presidentDeSeance.firstName,
          presidentDeSeanceFonctionAuCsm: presidentDeSeance.fonctionAuCsm,
          presidentDeSeanceGender: presidentDeSeance.gender,
          presidentDeSeanceLastName: presidentDeSeance.lastName,
          presidentDeSeanceTitre: presidentDeSeance.titre,
        }),
        ...(secretaireDeSeance && {
          secretaireDeSeanceFirstName: secretaireDeSeance.firstName,
          secretaireDeSeanceFonctionAuCsm: secretaireDeSeance.fonctionAuCsm,
          secretaireDeSeanceGender: secretaireDeSeance.gender,
          secretaireDeSeanceLastName: secretaireDeSeance.lastName,
          secretaireDeSeanceTitre: secretaireDeSeance.titre,
        }),
      },
      where: { id: versionId },
    });

    const accounts = await this.db.tx.user.findMany({
      select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
      where: { id: { in: membres.map(({ membreId }) => membreId) } },
    });
    const names = new Map(accounts.map(({ id, ...name }) => [id, name]));
    await this.db.tx.procesVerbalMembre.deleteMany({ where: { versionId } });
    await this.db.tx.procesVerbalMembre.createMany({
      data: membres.map((membre) => ({ ...membre, ...names.get(membre.membreId), versionId })),
    });
  }

  private async persistProcesVerbalDraftUpdatedBySystem(message: ProcesVerbalDraftUpdatedBySystem) {
    const at = this.clock.now();
    const versionId = await this.procesVerbalVersionFinder.latest(message);

    await this.db.tx.procesVerbalVersion.update({
      data: { systemUpdatedAt: at },
      where: { id: versionId },
    });
    await this.db.tx.procesVerbalVersionSystemUpdate.upsert({
      create: { at, cause: message.cause, versionId },
      update: { at },
      where: { primaryKey: { cause: message.cause, versionId } },
    });
  }

  private async persistProcesVerbalUpdateSkipped(message: ProcesVerbalUpdateSkipped) {
    const at = this.clock.now();
    const versionId = await this.procesVerbalVersionFinder.latest(message);

    await this.db.tx.procesVerbalVersionSkippedUpdate.upsert({
      create: { at, cause: message.cause, versionId },
      update: { at },
      where: { primaryKey: { cause: message.cause, versionId } },
    });
  }

  private async persistProcesVerbalSkippedUpdateSettled(message: ProcesVerbalSkippedUpdateSettled) {
    // what was skipped belongs to the validated version, a draft open on it or not
    const versionId = await this.procesVerbalVersionFinder.published(message);
    if (!versionId) return;

    await this.db.tx.procesVerbalVersionSkippedUpdate.deleteMany({
      where: { cause: message.cause, versionId },
    });
  }

  private async persistProcesVerbalDraftEdited(message: ProcesVerbalDraftEdited) {
    await this.db.tx.procesVerbalVersion.updateMany({
      data: { updatedAt: this.clock.now(), updatedBy: message.authorId },
      where: { procesVerbalId: message.procesVerbalId, status: 'DRAFT' },
    });
  }

  private async persistProcesVerbalDraftOpened(message: ProcesVerbalDraftOpened) {
    const validated = await this.db.tx.procesVerbalVersion.findFirst({
      include: {
        membres: { omit: { id: true, versionId: true } },
        nominationFiles: { omit: { createdAt: true, id: true, updatedAt: true, versionId: true } },
        procesVerbal: { select: { ordreDuJour: { select: { sessionId: true } } } },
        sectionIntros: { omit: { createdAt: true, updatedAt: true, versionId: true } },
        sectionTitles: { omit: { versionId: true } },
      } satisfies Prisma.ProcesVerbalVersionInclude,
      omit: {
        createdAt: true,
        createdBy: true,
        id: true,
        status: true,
        systemUpdatedAt: true,
        updatedAt: true,
        updatedBy: true,
        validatedAt: true,
        validatedBy: true,
      },
      orderBy: { version: 'desc' },
      where: { procesVerbalId: message.procesVerbalId, status: 'VALIDATED' },
    });

    if (!validated) throw new NotFoundException();
    const { membres, nominationFiles, procesVerbal, sectionIntros, sectionTitles, version, ...content } =
      validated;

    // like its membres, the draft names the magistrats as they are today; a hand-written block keeps its text
    const names = procesVerbal.ordreDuJour
      ? await this.nominationFilesFinder.magistratNames({
          ids: nominationFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []),
          sessionId: procesVerbal.ordreDuJour.sessionId,
        })
      : new Map<string, string>();

    // the draft starts as an exact copy: html and pdf stay empty until it is rendered again
    await this.db.tx.procesVerbalVersion.create({
      data: {
        ...content,
        createdBy: message.authorId,
        html: null,
        id: makeId('ProcesVerbalVersionId'),
        membres: { createMany: { data: membres } },
        nominationFiles: {
          createMany: {
            data: nominationFiles.map((file) => ({
              ...file,
              membresDeportes: parseNamedMembres(file.membresDeportes),
              name: (file.nominationFileId && names.get(file.nominationFileId)) ?? file.name,
              rapporteurs: parseNamedMembres(file.rapporteurs),
            })),
          },
        },
        pdfId: null,
        sectionIntros: { createMany: { data: sectionIntros } },
        sectionTitles: { createMany: { data: sectionTitles } },
        status: 'DRAFT',
        version: version + 1,
      },
    });
  }

  private async persistProcesVerbalDraftDiscarded(message: ProcesVerbalDraftDiscarded) {
    const drafts = await this.db.tx.procesVerbalVersion.findMany({
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { procesVerbalId: message.procesVerbalId, status: 'DRAFT' },
    });

    await this.discardVersions(drafts);
  }

  private async discardVersions(
    versions: readonly { id: string; pdf: { id: string; path: readonly string[] } | null }[],
  ): Promise<void> {
    if (versions.length === 0) return;

    await this.db.tx.procesVerbalVersion.deleteMany({
      where: { id: { in: versions.map(({ id }) => id) } },
    });

    const pdfs = versions.flatMap(({ pdf }) => (pdf ? [pdf] : []));
    if (pdfs.length === 0) return;

    this.files.delete(pdfs);
  }

  private async recomputeState(versionId: string): Promise<void> {
    await this.recomputeOutdated(versionId);
    await this.recomputeManuallyEdited(versionId);
    await this.resetDocumentData(versionId);
  }

  /**
   * a rewritten part makes the stored document stale, so it is dropped and rendered again on the
   * next read. The validation is left alone: editing a validated procès-verbal forks a draft instead.
   */
  private async resetDocumentData(versionId: string): Promise<void> {
    const version = await this.db.tx.procesVerbalVersion.findUnique({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { id: versionId },
    });
    await this.db.tx.procesVerbalVersion.update({
      data: { html: null, pdfId: null },
      where: { id: versionId },
    });

    if (!version?.pdf) return;
    this.files.delete([version.pdf]);
  }

  private async recomputeManuallyEdited(versionId: string): Promise<void> {
    const manuallyEditedProcesVerbal = await this.db.tx.procesVerbalVersion.findFirst({
      select: { id: true } satisfies Prisma.ProcesVerbalVersionSelect,
      where: {
        id: versionId,
        OR: [
          { introHtml: { not: null } },
          { conclusionHtml: { not: null } },
          { nominationFiles: { some: { htmlEdited: { not: null } } } },
          { nominationFiles: { some: { noteStatus: { not: 'GENERATED' } } } },
          { sectionIntros: { some: {} } },
          { sectionTitles: { some: { title: { not: null } } } },
        ],
      },
    });

    await this.db.tx.procesVerbalVersion.update({
      data: { isManuallyEdited: isDefined(manuallyEditedProcesVerbal) },
      where: { id: versionId },
    });
  }

  private async recomputeOutdated(versionId: string): Promise<void> {
    const outdatedProcesVerbal = await this.db.tx.procesVerbalVersion.findFirst({
      select: { id: true } satisfies Prisma.ProcesVerbalVersionSelect,
      where: {
        id: versionId,
        OR: [
          { introOutdated: true },
          { conclusionOutdated: true },
          { nominationFiles: { some: { htmlOutdated: true } } },
          { nominationFiles: { some: { noteOutdatedBy: { not: null } } } },
        ],
      },
    });

    await this.db.tx.procesVerbalVersion.update({
      data: { outdated: isDefined(outdatedProcesVerbal) },
      where: { id: versionId },
    });
  }

  private async persistProcesVerbalDeleted(message: ProcesVerbalDeleted) {
    await this.db.tx.ordreDuJour.updateMany({
      data: { procesVerbalId: null },
      where: { procesVerbalId: message.procesVerbalId },
    });

    // the versions cascade away with the procès-verbal, their stored files do not
    const versions = await this.db.tx.procesVerbalVersion.findMany({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { pdfId: { not: null }, procesVerbalId: message.procesVerbalId },
    });

    await this.db.tx.procesVerbal.delete({
      where: { id: message.procesVerbalId },
    });

    const pdfs = versions.flatMap(({ pdf }) => (pdf ? [pdf] : []));
    if (pdfs.length === 0) return;

    this.files.delete(pdfs);
  }

  private static hasOutcome<
    T extends { outcome: { comment: string | null; value: DocNominationFileOutcomeEnum } | null },
  >(file: T): file is T & { outcome: NonNullable<T['outcome']> } {
    return isDefined(file.outcome);
  }
}
