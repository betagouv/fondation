import { Propagation, Transactional } from '@nestjs-cls/transactional';
import {
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { makeId } from '../../../../../utils/id';
import { isDefined } from '../../../../../utils/is-defined';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { MembersService } from '../../../../members';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { formationEnumToPrismaFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import {
  currentNamesOf,
  namedMembersOf,
  parseNamedMembers,
} from '../../../shared/infrastructure/named-members';
import {
  OrdreDuJour,
  OrdreDuJourChairmanRenamed,
  OrdreDuJourCreated,
  OrdreDuJourDeleted,
  OrdreDuJourDraftDiscarded,
  OrdreDuJourDraftEdited,
  OrdreDuJourDraftOpened,
  OrdreDuJourDraftUpdatedBySystem,
  OrdreDuJourValidated,
  OrdreDuJourFileBlockEdited,
  OrdreDuJourFileBlockReset,
  OrdreDuJourFilesReportersUpdated,
  OrdreDuJourFilesUpdated,
  OrdreDuJourMetadataUpdated,
} from '../../domain/ordre-du-jour';
import { OrdreDuJourSnapshot } from '../../domain/ordre-du-jour-snapshot';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class OrdreDuJourRepository {
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly files: Files,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,

    private readonly members: MembersService,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional(Propagation.Mandatory)
  async persist(ordreDuJour: OrdreDuJour): Promise<void> {
    for (const message of ordreDuJour.messages) {
      if (message instanceof OrdreDuJourCreated) {
        await this.persistOrdreDuJourCreated(message);
      } else if (message instanceof OrdreDuJourMetadataUpdated) {
        await this.persistOrdreDuJourMetadataUpdated(message);
      } else if (message instanceof OrdreDuJourFilesUpdated) {
        await this.persistOrdreDuJourFilesUpdated(message);
      } else if (message instanceof OrdreDuJourDeleted) {
        await this.persistOrdreDuJourDeleted(message);
      } else if (message instanceof OrdreDuJourDraftOpened) {
        await this.persistOrdreDuJourDraftOpened(message);
      } else if (message instanceof OrdreDuJourValidated) {
        await this.persistOrdreDuJourValidated(message);
      } else if (message instanceof OrdreDuJourDraftDiscarded) {
        await this.persistOrdreDuJourDraftDiscarded(message);
      } else if (message instanceof OrdreDuJourDraftEdited) {
        await this.persistOrdreDuJourDraftEdited(message);
      } else if (message instanceof OrdreDuJourDraftUpdatedBySystem) {
        await this.persistOrdreDuJourDraftUpdatedBySystem(message);
      } else if (message instanceof OrdreDuJourFileBlockEdited) {
        await this.persistOrdreDuJourFileBlockEdited(message);
      } else if (message instanceof OrdreDuJourFileBlockReset) {
        await this.persistOrdreDuJourFileBlockReset(message);
      } else if (message instanceof OrdreDuJourFilesReportersUpdated) {
        await this.persistOrdreDuJourFilesReportersUpdated(message);
      } else if (message instanceof OrdreDuJourChairmanRenamed) {
        await this.persistOrdreDuJourChairmanRenamed(message);
      } else {
        assertNever(message);
      }
    }
  }

  @Transactional()
  async find(query: { actorId: string | null; ordreDuJourId: string }): Promise<OrdreDuJour> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.ordreDuJourId });

    const foundVersion = await this.db.tx.ordreDuJourVersion.findUnique({
      select: {
        date: true,
        status: true,
        pdfFileId: true,
        sessionMeetingDate: true,
        chairmanId: true,
        chairmanFirstName: true,
        chairmanLastName: true,
        chairman: { select: { firstName: true, id: true, lastName: true } },
        ordreDuJour: { select: { id: true, sessionId: true, officialReportId: true } },
        nominationFiles: {
          where: { nominationFileId: { not: null } },
          select: { id: true, nominationFileId: true, reporters: true, htmlEdited: true },
        },
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
    });

    if (!foundVersion) throw new NotFoundException();
    const foundOrdreDuJour = foundVersion.ordreDuJour;

    const snapshot = OrdreDuJourSnapshot.from({
      ordreDuJourId: makeId('OrdreDuJourId', foundOrdreDuJour.id),
      chairman: {
        firstName: foundVersion.chairmanFirstName,
        id: foundVersion.chairmanId,
        lastName: foundVersion.chairmanLastName,
      },
      date: DateOnly.fromUtcDate(foundVersion.date),
      sessionMeetingDate: DateOnly.fromUtcDate(foundVersion.sessionMeetingDate),
      nominationFiles: foundVersion.nominationFiles.flatMap((f) =>
        f.nominationFileId
          ? [
              {
                id: f.id,
                nominationFileId: f.nominationFileId,
                reporters: parseNamedMembers(f.reporters),
                isManuallyEdited: isDefined(f.htmlEdited),
              },
            ]
          : [],
      ),
    });

    const isValidated = foundVersion.status === 'VALIDATED';
    // only a validated ordre du jour can open a draft, which starts from the names of today
    const currentNames = isValidated
      ? currentNamesOf(
          (
            await this.docsNominationFilesFinder.find({
              ids: foundVersion.nominationFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []),
              sessionId: foundOrdreDuJour.sessionId,
            })
          ).items,
        )
      : undefined;

    return OrdreDuJour.from({
      snapshot,
      actorId: query.actorId ?? null,
      currentChairman: isValidated ? foundVersion.chairman : null,
      currentNames,
      isDocumentStored: isDefined(foundVersion.pdfFileId),
      isValidated,
      id: makeId('OrdreDuJourId', foundOrdreDuJour.id),
      sessionId: makeId('SessionId', foundOrdreDuJour.sessionId),
      officialReportId: foundOrdreDuJour.officialReportId
        ? makeId('OfficialReportId', foundOrdreDuJour.officialReportId)
        : null,
    });
  }

  private async persistOrdreDuJourCreated(message: OrdreDuJourCreated) {
    const sessions = await this.sessions.internalFindSessions({ sessionIds: [message.sessionId] });
    const session = sessions.get(message.sessionId);
    if (!session) throw new InternalServerErrorException();

    const formation = formationEnumToPrismaFormationEnum(session.formation);
    const name = session.name;

    return this.db.tx.ordreDuJour.create({
      data: {
        formation,
        sessionName: name.trim(),
        id: message.ordreDuJourId,
        createdBy: message.authorId,
        sessionId: message.sessionId,
        versions: {
          create: {
            version: 1,
            id: makeId('OrdreDuJourVersionId'),
            chairmanFirstName: message.chairman.firstName,
            chairmanLastName: message.chairman.lastName,
            chairmanGender: message.chairman.gender,
            date: message.date,
            sessionMeetingDate: message.sessionMeetingDate,
            createdBy: message.authorId,
            chairmanId: message.chairman.id,
            chairmanTitle: message.chairman.title,
            chairmanDisplayTitle: message.chairman.displayTitle,
            nominationFiles: {
              createMany: {
                data: message.nominationFiles.map((file) => ({
                  grade: file.grade,
                  name: file.name,
                  position: file.currentPosition,
                  number: file.number,
                  targetedGrade: file.targetedGrade,
                  targetedPosition: file.targetedPosition,
                  nominationFileId: file.id,
                  outcome: file.outcome?.value,
                  outcomeComment: file.outcome?.comment,
                  reporters: file.reporters,
                })),
              },
            },
          },
        },
      },
    });
  }

  private async persistOrdreDuJourMetadataUpdated(message: OrdreDuJourMetadataUpdated): Promise<void> {
    const chairman = await this.members.internalGetMember({ id: message.update.chairmanId });
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({
      where: { id: versionId },
      data: {
        date: message.update.date.toDate(),
        sessionMeetingDate: message.update.sessionMeetingDate.toDate(),

        chairmanId: chairman.id,
        chairmanFirstName: chairman.firstName,
        chairmanLastName: chairman.lastName,
        chairmanGender: chairman.gender,
        chairmanTitle: chairman.title,
        chairmanDisplayTitle: chairman.displayTitle,
      },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }

  private async persistOrdreDuJourFilesUpdated(message: OrdreDuJourFilesUpdated): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    if (message.update.removed.length > 0) {
      await this.db.tx.ordreDuJourNominationFile.deleteMany({
        where: {
          versionId,
          nominationFileId: { in: message.update.removed as string[] },
        },
      });
    }

    if (message.update.added.length > 0) {
      const { items: files } = await this.docsNominationFilesFinder.find({
        ids: message.update.added,
        sessionId: message.sessionId,
      });

      await this.db.tx.ordreDuJourNominationFile.createMany({
        data: files.map((file) => ({
          versionId,
          grade: file.magistrat.position.grade,
          name: file.magistrat.name,
          position: file.magistrat.position.label,
          number: file.number,
          targetedGrade: file.targetPosition.grade,
          targetedPosition: file.targetPosition.label,
          nominationFileId: file.id,
          outcome: file.outcome?.value,
          outcomeComment: file.outcome?.comment,
          reporters: namedMembersOf(file.reporters),
        })),
      });
    }

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async invalidateOrdreDuJourDocument(versionId: string): Promise<void> {
    const version = await this.db.tx.ordreDuJourVersion.findUnique({
      where: { id: versionId },
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.OrdreDuJourVersionSelect,
    });

    await this.db.tx.ordreDuJourVersion.update({
      where: { id: versionId },
      data: { html: null, pdfFileId: null },
    });

    if (version?.pdf) this.files.delete([version.pdf]);
  }

  private async persistOrdreDuJourDeleted(message: OrdreDuJourDeleted) {
    const found = await this.db.tx.ordreDuJour.findUnique({
      where: { id: message.ordreDuJourId },
      select: {
        officialReportId: true,
        versions: {
          select: { pdf: { select: { id: true, path: true } } },
          where: { pdfFileId: { not: null } },
        },
        officialReport: {
          select: {
            versions: {
              select: { pdf: { select: { id: true, path: true } } },
              where: { pdfId: { not: null } },
            },
          },
        },
        justicePresentationPlans: {
          select: { planId: true, plan: { select: { pdf: { select: { id: true, path: true } } } } },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });
    if (!found) return;

    if (found.officialReportId)
      await this.db.tx.officialReport.delete({ where: { id: found.officialReportId } });
    // every notice the ordre du jour belongs to goes with it, the other ordres du jour it held included
    const planIds = found.justicePresentationPlans.map(({ planId }) => planId);
    await this.db.tx.justicePresentationPlanToOrdreDuJour.deleteMany({ where: { planId: { in: planIds } } });
    await this.db.tx.justicePresentationPlan.deleteMany({ where: { id: { in: planIds } } });

    await this.db.tx.ordreDuJour.delete({ where: { id: message.ordreDuJourId } });

    const pdfs = [
      ...found.versions,
      ...(found.officialReport?.versions ?? []),
      ...found.justicePresentationPlans.map(({ plan }) => plan),
    ].flatMap(({ pdf }) => (pdf ? [pdf] : []));

    if (pdfs.length > 0) this.files.delete(pdfs);
  }

  private async persistOrdreDuJourDraftUpdatedBySystem(message: OrdreDuJourDraftUpdatedBySystem) {
    const at = this.clock.now();
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({ where: { id: versionId }, data: { systemUpdatedAt: at } });
    await this.db.tx.ordreDuJourVersionSystemUpdate.upsert({
      where: { primaryKey: { cause: message.cause, versionId } },
      create: { at, cause: message.cause, versionId },
      update: { at },
    });
  }

  private async persistOrdreDuJourDraftEdited(message: OrdreDuJourDraftEdited) {
    await this.db.tx.ordreDuJourVersion.updateMany({
      where: { ordreDuJourId: message.ordreDuJourId, status: 'DRAFT' },
      data: { updatedAt: this.clock.now(), updatedBy: message.authorId },
    });
  }

  private async persistOrdreDuJourDraftOpened(message: OrdreDuJourDraftOpened) {
    const validated = await this.db.tx.ordreDuJourVersion.findFirst({
      where: { ordreDuJourId: message.ordreDuJourId, status: 'VALIDATED' },
      orderBy: { version: 'desc' },
      select: {
        version: true,
        date: true,
        sessionMeetingDate: true,
        chairmanId: true,
        chairmanFirstName: true,
        chairmanLastName: true,
        chairmanTitle: true,
        chairmanDisplayTitle: true,
        chairmanGender: true,
        outdated: true,
        isManuallyEdited: true,
        ordreDuJour: { select: { sessionId: true } },
        nominationFiles: {
          select: {
            nominationFileId: true,
            number: true,
            name: true,
            grade: true,
            position: true,
            targetedPosition: true,
            targetedGrade: true,
            outcome: true,
            outcomeComment: true,
            reporters: true,
            htmlEdited: true,
            htmlEditedAt: true,
            htmlEditedBy: true,
            htmlOutdated: true,
          },
        },
      } satisfies Prisma.OrdreDuJourVersionSelect,
    });

    if (!validated) throw new NotFoundException();
    const { ordreDuJour, nominationFiles, version, ...content } = validated;

    // like its members, the draft names the magistrats as they are today; a hand-written block keeps its text
    const names = await this.docsNominationFilesFinder.magistratNames({
      ids: nominationFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []),
      sessionId: ordreDuJour.sessionId,
    });

    // the draft starts as an exact copy: html and pdf stay empty until it is rendered again
    await this.db.tx.ordreDuJourVersion.create({
      data: {
        ...content,
        createdBy: message.authorId,
        version: version + 1,
        status: 'DRAFT',
        id: makeId('OrdreDuJourVersionId'),
        ordreDuJourId: message.ordreDuJourId,
        nominationFiles: {
          createMany: {
            data: nominationFiles.map((file) => ({
              ...file,
              name: (file.nominationFileId && names.get(file.nominationFileId)) ?? file.name,
              reporters: parseNamedMembers(file.reporters),
            })),
          },
        },
      },
    });
  }

  private async persistOrdreDuJourValidated(message: OrdreDuJourValidated) {
    const versions = await this.db.tx.ordreDuJourVersion.findMany({
      where: { ordreDuJourId: message.ordreDuJourId },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        status: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.OrdreDuJourVersionSelect,
    });

    const [draft, ...superseded] = versions;
    if (!draft || draft.status === 'VALIDATED') throw new NotFoundException();

    await this.db.tx.ordreDuJourVersion.update({
      where: { id: draft.id },
      data: {
        status: 'VALIDATED',
        validatedAt: message.validatedAt,
        validatedBy: message.validatedBy,
      },
    });

    // the business asked for no history: validating drops the version it replaces
    await this.discardVersions(superseded);
  }

  private async persistOrdreDuJourDraftDiscarded(message: OrdreDuJourDraftDiscarded) {
    const draft = await this.db.tx.ordreDuJourVersion.findFirst({
      where: { ordreDuJourId: message.ordreDuJourId, status: 'DRAFT' },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.OrdreDuJourVersionSelect,
    });

    if (!draft) throw new NotFoundException();

    await this.discardVersions([draft]);
  }

  private async discardVersions(
    versions: readonly { id: string; pdf: { id: string; path: readonly string[] } | null }[],
  ): Promise<void> {
    if (versions.length === 0) return;

    await this.db.tx.ordreDuJourVersion.deleteMany({ where: { id: { in: versions.map(({ id }) => id) } } });

    const pdfs = versions.flatMap(({ pdf }) => (pdf ? [pdf] : []));
    if (pdfs.length > 0) {
      this.files.delete(pdfs);
    }
  }

  private async persistOrdreDuJourFileBlockEdited(message: OrdreDuJourFileBlockEdited) {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourNominationFile.updateMany({
      where: { nominationFileId: message.nominationFileId, versionId },
      data: {
        htmlEdited: message.html,
        htmlOutdated: message.outdated,
        htmlEditedAt: this.clock.now(),
        htmlEditedBy: message.authorId,
      },
    });

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourFileBlockReset(message: OrdreDuJourFileBlockReset) {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourNominationFile.updateMany({
      where: { nominationFileId: message.nominationFileId, versionId },
      data: { htmlEdited: null, htmlOutdated: false, htmlEditedAt: null, htmlEditedBy: null },
    });

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourFilesReportersUpdated(
    message: OrdreDuJourFilesReportersUpdated,
  ): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    for (const nf of message.files) {
      await this.db.tx.ordreDuJourNominationFile.updateMany({
        where: { nominationFileId: nf.nominationFileId, versionId },
        // a renaming leaves a block already outdated as it is
        data: { reporters: [...nf.reporters], ...(nf.isOutdated && { htmlOutdated: true }) },
      });
    }

    if (message.changesDocument) await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourChairmanRenamed(message: OrdreDuJourChairmanRenamed): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({
      where: { id: versionId },
      data: { chairmanFirstName: message.firstName, chairmanLastName: message.lastName },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }

  private async recomputeOrdreDuJourState(versionId: string): Promise<void> {
    const manuallyEdited = await this.db.tx.ordreDuJourVersion.findFirst({
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId, nominationFiles: { some: { htmlEdited: { not: null } } } },
    });

    const outdated = await this.db.tx.ordreDuJourVersion.findFirst({
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId, nominationFiles: { some: { htmlOutdated: true } } },
    });

    await this.db.tx.ordreDuJourVersion.update({
      where: { id: versionId },
      data: { isManuallyEdited: isDefined(manuallyEdited), outdated: isDefined(outdated) },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }
}
