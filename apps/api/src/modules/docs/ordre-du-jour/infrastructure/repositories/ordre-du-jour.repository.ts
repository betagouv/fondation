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
import { MembresService } from '../../../../membres';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { formationEnumToPrismaFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { DocsPropositionsFinder } from '../../../shared/infrastructure/finders/docs-propositions.finder';
import {
  currentNamesOf,
  namedMembresOf,
  parseNamedMembres,
} from '../../../shared/infrastructure/named-membres';
import {
  OrdreDuJour,
  OrdreDuJourCreated,
  OrdreDuJourDeleted,
  OrdreDuJourDraftDiscarded,
  OrdreDuJourDraftEdited,
  OrdreDuJourDraftOpened,
  OrdreDuJourDraftUpdatedBySystem,
  OrdreDuJourMetadataUpdated,
  OrdreDuJourPresidentDeSeanceRenamed,
  OrdreDuJourPropositionBlockEdited,
  OrdreDuJourPropositionBlockReset,
  OrdreDuJourPropositionsRapporteursUpdated,
  OrdreDuJourPropositionsUpdated,
  OrdreDuJourValidated,
} from '../../domain/ordre-du-jour';
import { OrdreDuJourSnapshot } from '../../domain/ordre-du-jour-snapshot';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class OrdreDuJourRepository {
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly files: Files,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,

    private readonly membres: MembresService,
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
      } else if (message instanceof OrdreDuJourPropositionsUpdated) {
        await this.persistOrdreDuJourPropositionsUpdated(message);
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
      } else if (message instanceof OrdreDuJourPropositionBlockEdited) {
        await this.persistOrdreDuJourPropositionBlockEdited(message);
      } else if (message instanceof OrdreDuJourPropositionBlockReset) {
        await this.persistOrdreDuJourPropositionBlockReset(message);
      } else if (message instanceof OrdreDuJourPropositionsRapporteursUpdated) {
        await this.persistOrdreDuJourPropositionsRapporteursUpdated(message);
      } else if (message instanceof OrdreDuJourPresidentDeSeanceRenamed) {
        await this.persistOrdreDuJourPresidentDeSeanceRenamed(message);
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
        ordreDuJour: { select: { id: true, procesVerbalId: true, sessionId: true } },
        pdfFileId: true,
        presidentDeSeance: { select: { firstName: true, id: true, lastName: true } },
        presidentDeSeanceFirstName: true,
        presidentDeSeanceId: true,
        presidentDeSeanceLastName: true,
        propositions: {
          select: { htmlEdited: true, id: true, propositionId: true, rapporteurs: true },
          where: { propositionId: { not: null } },
        },
        sessionMeetingDate: true,
        status: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
    });

    if (!foundVersion) throw new NotFoundException();
    const foundOrdreDuJour = foundVersion.ordreDuJour;

    const snapshot = OrdreDuJourSnapshot.from({
      date: DateOnly.fromUtcDate(foundVersion.date),
      ordreDuJourId: makeId('OrdreDuJourId', foundOrdreDuJour.id),
      presidentDeSeance: {
        firstName: foundVersion.presidentDeSeanceFirstName,
        id: foundVersion.presidentDeSeanceId,
        lastName: foundVersion.presidentDeSeanceLastName,
      },
      propositions: foundVersion.propositions.flatMap((f) =>
        f.propositionId
          ? [
              {
                id: f.id,
                isManuallyEdited: isDefined(f.htmlEdited),
                propositionId: f.propositionId,
                rapporteurs: parseNamedMembres(f.rapporteurs),
              },
            ]
          : [],
      ),
      sessionMeetingDate: DateOnly.fromUtcDate(foundVersion.sessionMeetingDate),
    });

    const isValidated = foundVersion.status === 'VALIDATED';
    // only a validated ordre du jour can open a draft, which starts from the names of today
    const currentNames = isValidated
      ? currentNamesOf(
          (
            await this.docsPropositionsFinder.find({
              ids: foundVersion.propositions.flatMap(({ propositionId }) => propositionId ?? []),
              sessionId: foundOrdreDuJour.sessionId,
            })
          ).items,
        )
      : undefined;

    return OrdreDuJour.from({
      actorId: query.actorId ?? null,
      currentNames,
      currentPresidentDeSeance: isValidated ? foundVersion.presidentDeSeance : null,
      id: makeId('OrdreDuJourId', foundOrdreDuJour.id),
      isDocumentStored: isDefined(foundVersion.pdfFileId),
      isValidated,
      procesVerbalId: foundOrdreDuJour.procesVerbalId
        ? makeId('ProcesVerbalId', foundOrdreDuJour.procesVerbalId)
        : null,
      sessionId: makeId('SessionId', foundOrdreDuJour.sessionId),
      snapshot,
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
        createdBy: message.authorId,
        formation,
        id: message.ordreDuJourId,
        sessionId: message.sessionId,
        sessionName: name.trim(),
        versions: {
          create: {
            createdBy: message.authorId,
            date: message.date,
            id: makeId('OrdreDuJourVersionId'),
            presidentDeSeanceFirstName: message.presidentDeSeance.firstName,
            presidentDeSeanceFonctionAuCsm: message.presidentDeSeance.fonctionAuCsm,
            presidentDeSeanceGender: message.presidentDeSeance.gender,
            presidentDeSeanceId: message.presidentDeSeance.id,
            presidentDeSeanceLastName: message.presidentDeSeance.lastName,
            presidentDeSeanceTitre: message.presidentDeSeance.titre,
            propositions: {
              createMany: {
                data: message.propositions.map((proposition) => ({
                  grade: proposition.grade,
                  name: proposition.name,
                  number: proposition.number,
                  outcome: proposition.outcome?.value,
                  outcomeComment: proposition.outcome?.comment,
                  poste: proposition.currentPoste,
                  propositionId: proposition.id,
                  rapporteurs: proposition.rapporteurs,
                  targetedGrade: proposition.targetedGrade,
                  targetedPoste: proposition.targetedPoste,
                })),
              },
            },
            sessionMeetingDate: message.sessionMeetingDate,
            version: 1,
          },
        },
      },
    });
  }

  private async persistOrdreDuJourMetadataUpdated(message: OrdreDuJourMetadataUpdated): Promise<void> {
    const presidentDeSeance = await this.membres.internalGetMembre({
      id: message.update.presidentDeSeanceId,
    });
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({
      data: {
        date: message.update.date.toDate(),
        presidentDeSeanceFirstName: presidentDeSeance.firstName,

        presidentDeSeanceFonctionAuCsm: presidentDeSeance.fonctionAuCsm,
        presidentDeSeanceGender: presidentDeSeance.gender,
        presidentDeSeanceId: presidentDeSeance.id,
        presidentDeSeanceLastName: presidentDeSeance.lastName,
        presidentDeSeanceTitre: presidentDeSeance.titre,
        sessionMeetingDate: message.update.sessionMeetingDate.toDate(),
      },
      where: { id: versionId },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }

  private async persistOrdreDuJourPropositionsUpdated(
    message: OrdreDuJourPropositionsUpdated,
  ): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    if (message.update.removed.length > 0) {
      await this.db.tx.ordreDuJourProposition.deleteMany({
        where: {
          propositionId: { in: message.update.removed as string[] },
          versionId,
        },
      });
    }

    if (message.update.added.length > 0) {
      const { items: propositions } = await this.docsPropositionsFinder.find({
        ids: message.update.added,
        sessionId: message.sessionId,
      });

      await this.db.tx.ordreDuJourProposition.createMany({
        data: propositions.map((proposition) => ({
          grade: proposition.magistrat.poste.grade,
          name: proposition.magistrat.name,
          number: proposition.number,
          outcome: proposition.outcome?.value,
          outcomeComment: proposition.outcome?.comment,
          poste: proposition.magistrat.poste.label,
          propositionId: proposition.id,
          rapporteurs: namedMembresOf(proposition.rapporteurs),
          targetedGrade: proposition.targetPoste.grade,
          targetedPoste: proposition.targetPoste.label,
          versionId,
        })),
      });
    }

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async invalidateOrdreDuJourDocument(versionId: string): Promise<void> {
    const version = await this.db.tx.ordreDuJourVersion.findUnique({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
    });

    await this.db.tx.ordreDuJourVersion.update({
      data: { html: null, pdfFileId: null },
      where: { id: versionId },
    });

    if (version?.pdf) this.files.delete([version.pdf]);
  }

  private async persistOrdreDuJourDeleted(message: OrdreDuJourDeleted) {
    const found = await this.db.tx.ordreDuJour.findUnique({
      select: {
        noticesDeRestitution: {
          select: {
            noticeDeRestitution: { select: { pdf: { select: { id: true, path: true } } } },
            noticeDeRestitutionId: true,
          },
        },
        procesVerbal: {
          select: {
            versions: {
              select: { pdf: { select: { id: true, path: true } } },
              where: { pdfId: { not: null } },
            },
          },
        },
        procesVerbalId: true,
        versions: {
          select: { pdf: { select: { id: true, path: true } } },
          where: { pdfFileId: { not: null } },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: message.ordreDuJourId },
    });
    if (!found) return;

    if (found.procesVerbalId) await this.db.tx.procesVerbal.delete({ where: { id: found.procesVerbalId } });
    // every notice the ordre du jour belongs to goes with it, the other ordres du jour it held included
    const noticeDeRestitutionIds = found.noticesDeRestitution.map(
      ({ noticeDeRestitutionId }) => noticeDeRestitutionId,
    );
    await this.db.tx.noticeDeRestitutionToOrdreDuJour.deleteMany({
      where: { noticeDeRestitutionId: { in: noticeDeRestitutionIds } },
    });
    await this.db.tx.noticeDeRestitution.deleteMany({ where: { id: { in: noticeDeRestitutionIds } } });

    await this.db.tx.ordreDuJour.delete({ where: { id: message.ordreDuJourId } });

    const pdfs = [
      ...found.versions,
      ...(found.procesVerbal?.versions ?? []),
      ...found.noticesDeRestitution.map(({ noticeDeRestitution }) => noticeDeRestitution),
    ].flatMap(({ pdf }) => (pdf ? [pdf] : []));

    if (pdfs.length > 0) this.files.delete(pdfs);
  }

  private async persistOrdreDuJourDraftUpdatedBySystem(message: OrdreDuJourDraftUpdatedBySystem) {
    const at = this.clock.now();
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({ data: { systemUpdatedAt: at }, where: { id: versionId } });
    await this.db.tx.ordreDuJourVersionSystemUpdate.upsert({
      create: { at, cause: message.cause, versionId },
      update: { at },
      where: { primaryKey: { cause: message.cause, versionId } },
    });
  }

  private async persistOrdreDuJourDraftEdited(message: OrdreDuJourDraftEdited) {
    await this.db.tx.ordreDuJourVersion.updateMany({
      data: { updatedAt: this.clock.now(), updatedBy: message.authorId },
      where: { ordreDuJourId: message.ordreDuJourId, status: 'DRAFT' },
    });
  }

  private async persistOrdreDuJourDraftOpened(message: OrdreDuJourDraftOpened) {
    const validated = await this.db.tx.ordreDuJourVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        date: true,
        isManuallyEdited: true,
        ordreDuJour: { select: { sessionId: true } },
        outdated: true,
        presidentDeSeanceFirstName: true,
        presidentDeSeanceFonctionAuCsm: true,
        presidentDeSeanceGender: true,
        presidentDeSeanceId: true,
        presidentDeSeanceLastName: true,
        presidentDeSeanceTitre: true,
        propositions: {
          select: {
            grade: true,
            htmlEdited: true,
            htmlEditedAt: true,
            htmlEditedBy: true,
            htmlOutdated: true,
            name: true,
            number: true,
            outcome: true,
            outcomeComment: true,
            poste: true,
            propositionId: true,
            rapporteurs: true,
            targetedGrade: true,
            targetedPoste: true,
          },
        },
        sessionMeetingDate: true,
        version: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: message.ordreDuJourId, status: 'VALIDATED' },
    });

    if (!validated) throw new NotFoundException();
    const { ordreDuJour, propositions, version, ...content } = validated;

    // like its membres, the draft names the magistrats as they are today; a hand-written block keeps its text
    const names = await this.docsPropositionsFinder.magistratNames({
      ids: propositions.flatMap(({ propositionId }) => propositionId ?? []),
      sessionId: ordreDuJour.sessionId,
    });

    // the draft starts as an exact copy: html and pdf stay empty until it is rendered again
    await this.db.tx.ordreDuJourVersion.create({
      data: {
        ...content,
        createdBy: message.authorId,
        id: makeId('OrdreDuJourVersionId'),
        ordreDuJourId: message.ordreDuJourId,
        propositions: {
          createMany: {
            data: propositions.map((proposition) => ({
              ...proposition,
              name: (proposition.propositionId && names.get(proposition.propositionId)) ?? proposition.name,
              rapporteurs: parseNamedMembres(proposition.rapporteurs),
            })),
          },
        },
        status: 'DRAFT',
        version: version + 1,
      },
    });
  }

  private async persistOrdreDuJourValidated(message: OrdreDuJourValidated) {
    const versions = await this.db.tx.ordreDuJourVersion.findMany({
      orderBy: { version: 'desc' },
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
        status: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: message.ordreDuJourId },
    });

    const [draft, ...superseded] = versions;
    if (!draft || draft.status === 'VALIDATED') throw new NotFoundException();

    await this.db.tx.ordreDuJourVersion.update({
      data: {
        status: 'VALIDATED',
        validatedAt: message.validatedAt,
        validatedBy: message.validatedBy,
      },
      where: { id: draft.id },
    });

    // the business asked for no history: validating drops the version it replaces
    await this.discardVersions(superseded);
  }

  private async persistOrdreDuJourDraftDiscarded(message: OrdreDuJourDraftDiscarded) {
    const draft = await this.db.tx.ordreDuJourVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        id: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJourId: message.ordreDuJourId, status: 'DRAFT' },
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

  private async persistOrdreDuJourPropositionBlockEdited(message: OrdreDuJourPropositionBlockEdited) {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourProposition.updateMany({
      data: {
        htmlEdited: message.html,
        htmlEditedAt: this.clock.now(),
        htmlEditedBy: message.authorId,
        htmlOutdated: message.outdated,
      },
      where: { propositionId: message.propositionId, versionId },
    });

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourPropositionBlockReset(message: OrdreDuJourPropositionBlockReset) {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourProposition.updateMany({
      data: { htmlEdited: null, htmlEditedAt: null, htmlEditedBy: null, htmlOutdated: false },
      where: { propositionId: message.propositionId, versionId },
    });

    await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourPropositionsRapporteursUpdated(
    message: OrdreDuJourPropositionsRapporteursUpdated,
  ): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    for (const proposition of message.propositions) {
      await this.db.tx.ordreDuJourProposition.updateMany({
        // a renaming leaves a block already outdated as it is
        data: {
          rapporteurs: [...proposition.rapporteurs],
          ...(proposition.isOutdated && { htmlOutdated: true }),
        },
        where: { propositionId: proposition.propositionId, versionId },
      });
    }

    if (message.changesDocument) await this.recomputeOrdreDuJourState(versionId);
  }

  private async persistOrdreDuJourPresidentDeSeanceRenamed(
    message: OrdreDuJourPresidentDeSeanceRenamed,
  ): Promise<void> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: message.ordreDuJourId });

    await this.db.tx.ordreDuJourVersion.update({
      data: { presidentDeSeanceFirstName: message.firstName, presidentDeSeanceLastName: message.lastName },
      where: { id: versionId },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }

  private async recomputeOrdreDuJourState(versionId: string): Promise<void> {
    const manuallyEdited = await this.db.tx.ordreDuJourVersion.findFirst({
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId, propositions: { some: { htmlEdited: { not: null } } } },
    });

    const outdated = await this.db.tx.ordreDuJourVersion.findFirst({
      select: { id: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId, propositions: { some: { htmlOutdated: true } } },
    });

    await this.db.tx.ordreDuJourVersion.update({
      data: { isManuallyEdited: isDefined(manuallyEdited), outdated: isDefined(outdated) },
      where: { id: versionId },
    });

    await this.invalidateOrdreDuJourDocument(versionId);
  }
}
