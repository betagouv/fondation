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
  PrismaOfficialReportNoteOutdatedByEnum,
  PrismaOfficialReportNoteStatusEnum,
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
  OfficialReport,
  OfficialReportConclusionEdited,
  OfficialReportConclusionReset,
  OfficialReportCreated,
  OfficialReportDeleted,
  OfficialReportFileNoteDeleted,
  OfficialReportFileNoteEdited,
  OfficialReportFileNoteReset,
  OfficialReportFileReset,
  OfficialReportIntroEdited,
  OfficialReportIntroReset,
  OfficialReportDraftDiscarded,
  OfficialReportDraftEdited,
  OfficialReportDraftOpened,
  OfficialReportDraftUpdatedBySystem,
  OfficialReportInvalidated,
  OfficialReportSectionIntroEdited,
  OfficialReportSectionIntroReset,
  OfficialReportSectionTitleEdited,
  OfficialReportSectionTitleReset,
  OfficialReportSkippedUpdateSettled,
  OfficialReportUpdated,
  OfficialReportUpdateSkipped,
  OfficialReportValidated,
} from '../../domain/official-report';
import { OfficialReportMembre } from '../../domain/official-report-membre';
import { OfficialReportMembresList } from '../../domain/official-report-membre-list';
import { OfficialReportOrdreDuJour } from '../../domain/official-report-ordre-du-jour';
import { OfficialReportSessionMeeting } from '../../domain/official-report-session-meeting';
import { OfficialReportSnapshot } from '../../domain/snapshot/official-report-snapshot';
import { OfficialReportSnapshotFile } from '../../domain/snapshot/official-report-snapshot-file';
import { OfficialReportSnapshotMeta } from '../../domain/snapshot/official-report-snapshot-meta';
import { OfficialReportVersionFinder } from '../finders/official-report-version.finder';
import { RECORDED_PRINT, recordedPrint } from '../recorded-print';
import { RECORDED_SIGNATORIES, recordedSignatories } from '../recorded-signatories';

@Injectable()
export class OfficialReportRepository {
  private readonly logger = new Logger(OfficialReportRepository.name);
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly nominationFilesFinder: DocsNominationFilesFinder,
    private readonly files: Files,
    private readonly officialReportVersionFinder: OfficialReportVersionFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async find(query: { actorId: string | null; id: string }): Promise<OfficialReport> {
    const versionId = await this.officialReportVersionFinder.latest({ officialReportId: query.id });
    const version = await this.db.tx.officialReportVersion.findUnique({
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
        officialReport: {
          select: {
            id: true,
            ordreDuJour: {
              select: {
                formation: true,
                id: true,
                officialReportId: true,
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
        pdfId: true,
        sessionMeetingDate: true,
        sessionMeetingEndingTime: true,
        sessionMeetingStartingTime: true,
        validatedAt: true,
      } satisfies Prisma.OfficialReportVersionSelect,
      where: { id: versionId },
    });

    if (!version) throw new NotFoundException();
    const officialReport = { ...version, ...version.officialReport };

    const officialReportId = makeId('OfficialReportId', officialReport.id);
    const rawOrdreDuJour = assertIsDefined(
      officialReport.ordreDuJour,
      `Official Report "${query.id}" has no ordre du jour`,
    );
    // the report speaks of the ordre du jour as it was validated, and of its draft only while the ordre du jour
    // has never been validated, which is the one case where nothing else exists to speak of
    const ordreDuJourDate = assertIsDefined(
      ordreDuJourContentOf(rawOrdreDuJour.versions)?.date,
      `Official Report "${query.id}" has no ordre du jour version`,
    );

    const { date } = await this.sessions.internalGetSession({ sessionId: rawOrdreDuJour.sessionId });

    const ordreDuJour = OfficialReportOrdreDuJour.from({
      ignoreOfficialReportId: officialReportId,
      ordreDuJour: {
        date: DateOnly.fromUtcDate(ordreDuJourDate),
        formation: prismaFormationEnumToFormationEnum(rawOrdreDuJour.formation),
        id: rawOrdreDuJour.id,
        officialReportId: rawOrdreDuJour.officialReportId,
        session: { date, id: rawOrdreDuJour.sessionId },
      },
    });

    const membres = OfficialReportMembresList.from(
      officialReport.membres.map((membre) =>
        OfficialReportMembre.recorded({ ...membre, gender: prismaGenderEnumToGenderEnum(membre.gender) }),
      ),
    );

    const { presidentDeSeance, secretaireDeSeance } = recordedSignatories(officialReport);

    const files = await this.findOfficialReportFiles({ id: query.id });

    const sessionMeeting = OfficialReportSessionMeeting.from({
      date: DateOnly.fromUtcDate(officialReport.sessionMeetingDate),
      endTime: dateToTimeOnly(officialReport.sessionMeetingEndingTime),
      startTime: dateToTimeOnly(officialReport.sessionMeetingStartingTime),
    });

    // what the validated version prints, which a draft opened on it copies until it is rendered again
    const published = await this.db.tx.officialReportVersion.findFirst({
      orderBy: { version: 'desc' },
      select: { ...RECORDED_PRINT } satisfies Prisma.OfficialReportVersionSelect,
      where: { officialReportId: query.id, status: 'VALIDATED' },
    });
    const printed = published && recordedPrint(published);

    const snapshot = OfficialReportSnapshot.from({
      files,
      hasRenunciation: officialReport.hasRenunciation,
      justiceDepartmentContactId: officialReport.justiceDepartmentContactId,
      manuallyEditedPart: {
        conclusion: isDefined(officialReport.conclusionHtml?.trim() || undefined),
        intro: isDefined(officialReport.introHtml?.trim() || undefined),
      },
      membres,
      ordreDuJour,
      presidentDeSeance,
      printedDates: printed && { ordreDuJour: printed.ordreDuJourDate, session: printed.sessionDate },
      secretaireDeSeance,
      sessionMeeting,
    });

    const isValidated = isDefined(officialReport.validatedAt);
    // only a validated report can open a draft, which starts from the names of today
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

    return OfficialReport.from({
      actorId: query.actorId ?? null,
      currentNames,
      id: officialReportId,
      isDocumentStored: isDefined(officialReport.pdfId),
      isValidated,
      snapshot: snapshot,
    });
  }

  /**
   * Streaming the files to compute their projected version as {@link PlainOfficialReportSnapshotFile}.
   *
   * This is intended as a memory-efficient process, since we don't need the whole object.
   * Especially `editedHtml` which is potentially large)
   */
  private async findOfficialReportFiles(query: {
    id: string;
  }): Promise<Map<string, OfficialReportSnapshotFile>> {
    const map = new Map<string, OfficialReportSnapshotFile>();
    let cursor: bigint | undefined = undefined;

    do {
      const files: {
        htmlEdited: string | null;
        htmlFromOrdreDuJour: boolean;
        id: bigint;
        membresDeportes: Prisma.JsonValue;
        nominationFileId: string | null;
        note: string | null;
        noteOutdatedBy: PrismaOfficialReportNoteOutdatedByEnum | null;
        noteStatus: PrismaOfficialReportNoteStatusEnum;
        outcome: PrismaDocsFileOutcomeEnum;
        outcomeComment: string | null;
        rapporteurs: Prisma.JsonValue;
      }[] = await this.db.tx.officialReportNominationFile.findMany({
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
        } satisfies Prisma.OfficialReportNominationFileSelect,
        skip: isDefined(cursor) ? 1 : 0,
        take: 25,
        where: { versionId: await this.officialReportVersionFinder.latest({ officialReportId: query.id }) },
      });

      cursor = files.at(-1)?.id;

      for (const file of files) {
        if (!file.nominationFileId) continue;

        map.set(
          file.nominationFileId,
          OfficialReportSnapshotFile.from({
            // a sentence taken from the ordre du jour is the ordre du jour's to keep up to date, not the report's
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
  async persist(report: OfficialReport): Promise<void> {
    for (const message of report.messages) {
      if (message instanceof OfficialReportCreated) {
        await this.persistOfficialReportCreated(message);
      } else if (message instanceof OfficialReportUpdated) {
        await this.persistOfficialReportUpdated(message);
      } else if (message instanceof OfficialReportDeleted) {
        await this.persistOfficialReportDeleted(message);
      } else if (message instanceof OfficialReportIntroEdited) {
        await this.persistOfficialReportIntroEdited(message);
      } else if (message instanceof OfficialReportIntroReset) {
        await this.persistOfficialReportIntroReset(message);
      } else if (message instanceof OfficialReportConclusionEdited) {
        await this.persistOfficialReportConclusionEdited(message);
      } else if (message instanceof OfficialReportConclusionReset) {
        await this.persistOfficialReportConclusionReset(message);
      } else if (message instanceof OfficialReportFileReset) {
        await this.persistOfficialReportFileReset(message);
      } else if (message instanceof OfficialReportFileNoteEdited) {
        await this.persistOfficialReportFileNoteEdited(message);
      } else if (message instanceof OfficialReportFileNoteDeleted) {
        await this.persistOfficialReportFileNoteDeleted(message);
      } else if (message instanceof OfficialReportFileNoteReset) {
        await this.persistOfficialReportFileNoteReset(message);
      } else if (message instanceof OfficialReportSectionTitleEdited) {
        await this.persistOfficialReportSectionTitleEdited(message);
      } else if (message instanceof OfficialReportSectionTitleReset) {
        await this.persistOfficialReportSectionTitleReset(message);
      } else if (message instanceof OfficialReportSectionIntroEdited) {
        await this.persistOfficialReportSectionIntroEdited(message);
      } else if (message instanceof OfficialReportSectionIntroReset) {
        await this.persistOfficialReportSectionIntroReset(message);
      } else if (message instanceof OfficialReportValidated) {
        await this.persistOfficialReportValidated(message);
      } else if (message instanceof OfficialReportInvalidated) {
        await this.persistOfficialReportInvalidated(message);
      } else if (message instanceof OfficialReportDraftOpened) {
        await this.persistOfficialReportDraftOpened(message);
      } else if (message instanceof OfficialReportDraftDiscarded) {
        await this.persistOfficialReportDraftDiscarded(message);
      } else if (message instanceof OfficialReportDraftEdited) {
        await this.persistOfficialReportDraftEdited(message);
      } else if (message instanceof OfficialReportDraftUpdatedBySystem) {
        await this.persistOfficialReportDraftUpdatedBySystem(message);
      } else if (message instanceof OfficialReportUpdateSkipped) {
        await this.persistOfficialReportUpdateSkipped(message);
      } else if (message instanceof OfficialReportSkippedUpdateSettled) {
        await this.persistOfficialReportSkippedUpdateSettled(message);
      } else {
        assertNever(message);
      }
    }
  }

  private async persistOfficialReportCreated(message: OfficialReportCreated) {
    const justiceContact = await this.resolveJusticeContact(message.snapshot.meta.justiceDepartmentContactId);
    const nominationFiles = await this.resolveOrdreDuJourNominationFiles(message);

    await this.db.tx.officialReport.create({
      data: {
        authorId: message.authorId,
        id: message.id,
        ordreDuJour: { connect: { id: message.snapshot.meta.ordreDuJour.id } },
        versions: {
          create: {
            ...this.versionContent({ justiceContact, snapshot: message.snapshot.meta }),
            createdBy: message.authorId,
            id: makeId('OfficialReportVersionId'),
            membres: { createMany: { data: this.membreData(message.snapshot.meta) } },
            nominationFiles: { createMany: { data: nominationFiles } },
            version: 1,
          },
        },
      },
    });
  }

  private async persistOfficialReportUpdated(message: OfficialReportUpdated) {
    const justiceContact = await this.resolveJusticeContact(message.snapshot.justiceDepartmentContactId);
    const versionId = await this.officialReportVersionFinder.latest({ officialReportId: message.id });

    await this.db.tx.officialReportMembre.deleteMany({ where: { versionId } });
    await this.db.tx.officialReportVersion.update({
      data: {
        ...this.versionContent({ justiceContact, snapshot: message.snapshot }),
        membres: { createMany: { data: this.membreData(message.snapshot) } },
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportInvalidated(message: OfficialReportInvalidated) {
    const filesToCreate = message.diff.files
      .filter((file) => file.action === 'create')
      .map((file) => file.nominationFileId);

    if (filesToCreate.length > 0) {
      const self = await this.db.tx.officialReport.findUniqueOrThrow({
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
        } satisfies Prisma.OfficialReportSelect,
        where: { id: message.officialReportId },
      });
      const rawOrdreDuJour = assertIsDefined(self.ordreDuJour);
      const { sessionId } = rawOrdreDuJour;
      const versionId = await this.officialReportVersionFinder.latest(message);
      const files = await this.resolveNominationFiles({
        ids: filesToCreate,
        // a file joining the report late takes the ordre du jour block as it stands, like the others did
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

      await this.db.tx.officialReportNominationFile.createMany({
        data: files.map((file) => ({ ...file, versionId })),
      });
    }

    const editedVersionId = await this.officialReportVersionFinder.latest(message);

    const filesToUpdate = message.diff.files.filter(
      (file): file is typeof file & { action: 'outdate' | 'rename' | 'update' } =>
        file.action === 'outdate' || file.action === 'rename' || file.action === 'update',
    );
    // the snapshot was read before the draft was opened, so its row ids name the version being
    // replaced: the proposition is what the write follows from one version to the next
    for (const file of filesToUpdate) {
      await this.db.tx.officialReportNominationFile.updateMany({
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

      await this.db.tx.officialReportNominationFile.updateMany({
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
      await this.db.tx.officialReportNominationFile.deleteMany({
        where: { nominationFileId: { in: filesToDelete }, versionId: editedVersionId },
      });
    }

    await this.db.tx.officialReportVersion.update({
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
    message: OfficialReportCreated | OfficialReportUpdated,
  ): Promise<Prisma.OfficialReportNominationFileUncheckedCreateWithoutVersionInput[]> {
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
          message instanceof OfficialReportCreated
            ? message.snapshot.meta.ordreDuJour.id
            : message.snapshot.ordreDuJour.id,
      },
    });

    if (!ordreDuJour) return [];

    const published = ordreDuJourContentOf(ordreDuJour.versions);
    if (!published) return [];

    // the two documents write the very same sentence for a file, so a block the ordre du jour carries by
    // hand is taken as is. From then on the report owns its copy: later ordre du jour editions leave it be.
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
      .filter((file) => OfficialReportRepository.hasOutcome(file))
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
    snapshot: OfficialReportSnapshotMeta;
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
    membres: OfficialReportMembresList;
  }): Prisma.OfficialReportMembreCreateManyVersionInput[] {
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

  private async persistOfficialReportIntroEdited(message: OfficialReportIntroEdited) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportVersion.update({
      data: {
        introHtml: message.html,
        introOutdated: message.outdated,
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportIntroReset(message: OfficialReportIntroReset) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportVersion.update({
      data: { introHtml: null, introOutdated: false },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportConclusionEdited(message: OfficialReportConclusionEdited) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportVersion.update({
      data: {
        conclusionHtml: message.html,
        conclusionOutdated: message.outdated,
      },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportConclusionReset(message: OfficialReportConclusionReset) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportVersion.update({
      data: { conclusionHtml: null, conclusionOutdated: false },
      where: { id: versionId },
    });

    await this.recomputeState(versionId);
  }

  /** a block is given back to the ordre du jour's sentence when the ordre du jour wrote one, not to the template */
  private async persistOfficialReportFileReset(message: OfficialReportFileReset) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    const proposal = await this.ordreDuJourProposalOf(message);

    await this.db.tx.officialReportNominationFile.updateMany({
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

  private async persistOfficialReportFileNoteEdited(message: OfficialReportFileNoteEdited) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportNominationFile.updateMany({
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

  private async persistOfficialReportFileNoteDeleted(message: OfficialReportFileNoteDeleted) {
    await this.emptyFileNote(message);
  }

  private async persistOfficialReportFileNoteReset(message: OfficialReportFileNoteReset) {
    const { nominationFileId, officialReportId } = message;
    await this.emptyFileNote({ nominationFileId, officialReportId, status: 'GENERATED' });
  }

  private async emptyFileNote(message: {
    nominationFileId: string;
    officialReportId: string;
    status: PrismaOfficialReportNoteStatusEnum;
  }) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportNominationFile.updateMany({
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
    message: OfficialReportFileReset,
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
      where: { officialReportId: message.officialReportId.toString() },
    });

    const file = ordreDuJourContentOf(ordreDuJour?.versions ?? [])?.nominationFiles[0];
    return file?.htmlEdited
      ? { at: file.htmlEditedAt, by: file.htmlEditedBy, html: file.htmlEdited }
      : undefined;
  }

  private async persistOfficialReportSectionTitleEdited(message: OfficialReportSectionTitleEdited) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportSectionTitle.upsert({
      create: { outcome: message.outcome, title: message.text, versionId },
      update: { title: message.text },
      where: { primaryKey: { outcome: message.outcome, versionId } },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportSectionTitleReset(message: OfficialReportSectionTitleReset) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportSectionTitle.deleteMany({
      where: { outcome: message.outcome, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportSectionIntroEdited(message: OfficialReportSectionIntroEdited) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportSectionIntro.upsert({
      create: { html: message.html, outcome: message.outcome, versionId },
      update: { html: message.html },
      where: { primaryKey: { outcome: message.outcome, versionId } },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportSectionIntroReset(message: OfficialReportSectionIntroReset) {
    const versionId = await this.officialReportVersionFinder.latest(message);
    await this.db.tx.officialReportSectionIntro.deleteMany({
      where: { outcome: message.outcome, versionId },
    });

    await this.recomputeState(versionId);
  }

  private async persistOfficialReportValidated(message: OfficialReportValidated) {
    const versions = await this.db.tx.officialReportVersion.findMany({
      orderBy: { version: 'desc' },
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
        status: true,
      } satisfies Prisma.OfficialReportVersionSelect,
      where: { officialReportId: message.officialReportId },
    });

    const [draft, ...superseded] = versions;
    if (!draft || draft.status === 'VALIDATED') throw new NotFoundException();

    await this.recordPrintedNames(draft.id);
    await this.db.tx.officialReportVersion.update({
      data: { status: 'VALIDATED', validatedAt: message.validatedAt, validatedBy: message.validatedBy },
      where: { id: draft.id },
    });

    // the business asked for no history: validating drops the version it replaces
    await this.discardVersions(superseded);
  }

  /**
   * a draft prints everyone as their account stands today, and a validated report never changes:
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
    const version = await this.db.tx.officialReportVersion.findUniqueOrThrow({
      select: {
        membres: { omit: { id: true, versionId: true } },
        presidentDeSeance: { select: signatory },
        secretaireDeSeance: { select: signatory },
      } satisfies Prisma.OfficialReportVersionSelect,
      where: { id: versionId },
    });
    const { presidentDeSeance, membres, secretaireDeSeance } = version;

    await this.db.tx.officialReportVersion.update({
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
    await this.db.tx.officialReportMembre.deleteMany({ where: { versionId } });
    await this.db.tx.officialReportMembre.createMany({
      data: membres.map((membre) => ({ ...membre, ...names.get(membre.membreId), versionId })),
    });
  }

  private async persistOfficialReportDraftUpdatedBySystem(message: OfficialReportDraftUpdatedBySystem) {
    const at = this.clock.now();
    const versionId = await this.officialReportVersionFinder.latest(message);

    await this.db.tx.officialReportVersion.update({
      data: { systemUpdatedAt: at },
      where: { id: versionId },
    });
    await this.db.tx.officialReportVersionSystemUpdate.upsert({
      create: { at, cause: message.cause, versionId },
      update: { at },
      where: { primaryKey: { cause: message.cause, versionId } },
    });
  }

  private async persistOfficialReportUpdateSkipped(message: OfficialReportUpdateSkipped) {
    const at = this.clock.now();
    const versionId = await this.officialReportVersionFinder.latest(message);

    await this.db.tx.officialReportVersionSkippedUpdate.upsert({
      create: { at, cause: message.cause, versionId },
      update: { at },
      where: { primaryKey: { cause: message.cause, versionId } },
    });
  }

  private async persistOfficialReportSkippedUpdateSettled(message: OfficialReportSkippedUpdateSettled) {
    // what was skipped belongs to the validated version, a draft open on it or not
    const versionId = await this.officialReportVersionFinder.published(message);
    if (!versionId) return;

    await this.db.tx.officialReportVersionSkippedUpdate.deleteMany({
      where: { cause: message.cause, versionId },
    });
  }

  private async persistOfficialReportDraftEdited(message: OfficialReportDraftEdited) {
    await this.db.tx.officialReportVersion.updateMany({
      data: { updatedAt: this.clock.now(), updatedBy: message.authorId },
      where: { officialReportId: message.officialReportId, status: 'DRAFT' },
    });
  }

  private async persistOfficialReportDraftOpened(message: OfficialReportDraftOpened) {
    const validated = await this.db.tx.officialReportVersion.findFirst({
      include: {
        membres: { omit: { id: true, versionId: true } },
        nominationFiles: { omit: { createdAt: true, id: true, updatedAt: true, versionId: true } },
        officialReport: { select: { ordreDuJour: { select: { sessionId: true } } } },
        sectionIntros: { omit: { createdAt: true, updatedAt: true, versionId: true } },
        sectionTitles: { omit: { versionId: true } },
      } satisfies Prisma.OfficialReportVersionInclude,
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
      where: { officialReportId: message.officialReportId, status: 'VALIDATED' },
    });

    if (!validated) throw new NotFoundException();
    const { membres, nominationFiles, officialReport, sectionIntros, sectionTitles, version, ...content } =
      validated;

    // like its membres, the draft names the magistrats as they are today; a hand-written block keeps its text
    const names = officialReport.ordreDuJour
      ? await this.nominationFilesFinder.magistratNames({
          ids: nominationFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []),
          sessionId: officialReport.ordreDuJour.sessionId,
        })
      : new Map<string, string>();

    // the draft starts as an exact copy: html and pdf stay empty until it is rendered again
    await this.db.tx.officialReportVersion.create({
      data: {
        ...content,
        createdBy: message.authorId,
        html: null,
        id: makeId('OfficialReportVersionId'),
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

  private async persistOfficialReportDraftDiscarded(message: OfficialReportDraftDiscarded) {
    const drafts = await this.db.tx.officialReportVersion.findMany({
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.OfficialReportVersionSelect,
      where: { officialReportId: message.officialReportId, status: 'DRAFT' },
    });

    await this.discardVersions(drafts);
  }

  private async discardVersions(
    versions: readonly { id: string; pdf: { id: string; path: readonly string[] } | null }[],
  ): Promise<void> {
    if (versions.length === 0) return;

    await this.db.tx.officialReportVersion.deleteMany({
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
   * next read. The validation is left alone: editing a validated report forks a draft instead.
   */
  private async resetDocumentData(versionId: string): Promise<void> {
    const version = await this.db.tx.officialReportVersion.findUnique({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.OfficialReportVersionSelect,
      where: { id: versionId },
    });
    await this.db.tx.officialReportVersion.update({
      data: { html: null, pdfId: null },
      where: { id: versionId },
    });

    if (!version?.pdf) return;
    this.files.delete([version.pdf]);
  }

  private async recomputeManuallyEdited(versionId: string): Promise<void> {
    const manuallyEditedOfficialReport = await this.db.tx.officialReportVersion.findFirst({
      select: { id: true } satisfies Prisma.OfficialReportVersionSelect,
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

    await this.db.tx.officialReportVersion.update({
      data: { isManuallyEdited: isDefined(manuallyEditedOfficialReport) },
      where: { id: versionId },
    });
  }

  private async recomputeOutdated(versionId: string): Promise<void> {
    const outdatedOfficialReport = await this.db.tx.officialReportVersion.findFirst({
      select: { id: true } satisfies Prisma.OfficialReportVersionSelect,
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

    await this.db.tx.officialReportVersion.update({
      data: { outdated: isDefined(outdatedOfficialReport) },
      where: { id: versionId },
    });
  }

  private async persistOfficialReportDeleted(message: OfficialReportDeleted) {
    await this.db.tx.ordreDuJour.updateMany({
      data: { officialReportId: null },
      where: { officialReportId: message.officialReportId },
    });

    // the versions cascade away with the report, their stored files do not
    const versions = await this.db.tx.officialReportVersion.findMany({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.OfficialReportVersionSelect,
      where: { officialReportId: message.officialReportId, pdfId: { not: null } },
    });

    await this.db.tx.officialReport.delete({
      where: { id: message.officialReportId },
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
