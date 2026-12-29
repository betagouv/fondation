import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockOfficialReportsRawQuery } from '../../../../../generated/prisma/sql';
import { assertNever } from '../../../../../utils/assert-never';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { nominationFileOutcomeToDocNominationFileOutcome } from '../../../shared/domain/doc-nomination-file-outcome';
import {
  DocsNominationFilesFinder,
  type FoundDocsNominationFiles,
} from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import { namedMembresOf } from '../../../shared/infrastructure/named-membres';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import { readsTheSame } from '../../../shared/infrastructure/services/renderers/helpers';
import { InvalidateOfficialReportCommand } from '../../domain/official-report-types';
import { OfficialReportVersionFinder } from '../finders/official-report-version.finder';
import { OfficialReportRepository } from '../repositories/official-report.repository';

@Injectable()
export class InvalidateOfficialReportUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly officialReportRepository: OfficialReportRepository,
    private readonly officialReportVersionFinder: OfficialReportVersionFinder,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'SessionAffectationVersionPublished':
        return this.invalidate(await this.mapSessionAffectationVersionPublished({ invalidation }));

      case 'SessionDateUpdated':
        return this.invalidate(await this.mapSessionDateUpdated({ invalidation }));

      case 'OrdreDuJourDateUpdated':
        return this.invalidate(await this.mapOrdreDuJourDateUpdated({ invalidation }));

      case 'OrdreDuJourNominationFilesUpdated':
        return this.invalidate(await this.mapOrdreDuJourNominationFilesUpdated({ invalidation }));

      case 'OrdreDuJourFileBlockEdited':
        return this.invalidate(await this.mapOrdreDuJourFileBlockEdited({ invalidation }));

      case 'NominationFilesOutcomeUpdated':
        return this.invalidate(await this.mapNominationFilesOutcomeUpdated({ invalidation }));

      case 'NominationFilesDeportsUpdated':
        return this.invalidate(await this.mapNominationFilesDeportsUpdated({ invalidation }));

      case 'MembreRenamed':
        return this.invalidate(await this.mapMembreRenamed({ invalidation }));

      // the report speaks of the validated version, so a draft edited on it changes nothing until it is
      // validated: its propositions are sent here, its date as an OrdreDuJourDateUpdated by OrdresDuJourService
      case 'OrdreDuJourValidated':
        return this.invalidate(
          await this.mapOrdreDuJourNominationFilesUpdated({
            invalidation: { payload: invalidation.payload, type: 'OrdreDuJourNominationFilesUpdated' },
          }),
        );

      default:
        return assertNever(invalidation);
    }
  }

  private async invalidate(commands: readonly InvalidateOfficialReportCommand[]): Promise<void> {
    if (commands.length === 0) return;

    // a discard of the draft either sees this update or is followed by it, never in between
    await this.db.tx.$queryRawTyped(lockOfficialReportsRawQuery(commands.map(({ id }) => id)));

    for (const command of commands) {
      const officialReport = await this.officialReportRepository
        .find({ actorId: null, id: command.id })
        .catch((error: unknown) => {
          if (error instanceof NotFoundException) return null;
          throw error;
        });

      if (!officialReport) continue;

      officialReport.invalidate(command);
      await this.officialReportRepository.persist(officialReport);
    }
  }

  private async mapNominationFilesOutcomeUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'NominationFilesOutcomeUpdated' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const files = query.invalidation.payload.files.flatMap(({ comment, nominationFileId, outcome }) =>
      isDefined(outcome)
        ? [
            {
              nominationFileId,
              outcome: { comment, value: nominationFileOutcomeToDocNominationFileOutcome(outcome) },
            },
          ]
        : [],
    );
    if (files.length === 0) return [];

    const reportFiles = await this.db.tx.officialReportNominationFile.findMany({
      where: { nominationFileId: { in: files.map(({ nominationFileId }) => nominationFileId) } },
      select: {
        nominationFileId: true,
        version: { select: { officialReportId: true } },
      } satisfies Prisma.OfficialReportNominationFileSelect,
    });

    // a report holding a draft carries a file twice, and it is invalidated once
    const nominationFileIdsPerReport = new Map<string, Set<string | null>>();
    for (const { nominationFileId, version } of reportFiles) {
      const nominationFileIds = nominationFileIdsPerReport.get(version.officialReportId) ?? new Set();
      nominationFileIdsPerReport.set(version.officialReportId, nominationFileIds.add(nominationFileId));
    }

    return [...nominationFileIdsPerReport].map(([officialReportId, nominationFileIds]) => ({
      type: 'NominationFilesOutcomeUpdated',
      id: officialReportId,
      payload: { files: files.filter(({ nominationFileId }) => nominationFileIds.has(nominationFileId)) },
    }));
  }

  private async mapNominationFilesDeportsUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'NominationFilesDeportsUpdated' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const reportFiles = await this.db.tx.officialReportNominationFile.findMany({
      where: { nominationFileId: { in: [...query.invalidation.payload.nominationFileIds] } },
      select: {
        nominationFileId: true,
        version: { select: { officialReportId: true } },
      } satisfies Prisma.OfficialReportNominationFileSelect,
    });
    if (reportFiles.length === 0) return [];

    const { items } = await this.docsNominationFilesFinder.find({
      ids: [...new Set(reportFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []))],
      sessionId: query.invalidation.payload.sessionId,
    });

    // a report holding a draft carries a file twice, and it is invalidated once
    const nominationFileIdsPerReport = Map.groupBy(reportFiles, ({ version }) => version.officialReportId)
      .entries()
      .map(
        ([officialReportId, files]) =>
          [officialReportId, new Set(files.map((f) => f.nominationFileId))] as const,
      );

    return [...nominationFileIdsPerReport].map(([officialReportId, nominationFileIds]) => ({
      type: 'NominationFilesDeportsUpdated',
      id: officialReportId,
      payload: {
        files: items
          .filter(({ id }) => nominationFileIds.has(id))
          .map((file) => ({
            membresDeportes: namedMembresOf(file.membresDeportes),
            nominationFileId: file.id,
          })),
      },
    }));
  }

  /** a row whose name the migration could not tie to a membre keeps a null id: a rename does not reach it */
  private async mapMembreRenamed(query: {
    invalidation: Extract<DocInvalidation, { type: 'MembreRenamed' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const { change, userId } = query.invalidation.payload;
    const membre = [{ id: userId }];
    const reportFiles = await this.db.tx.officialReportNominationFile.findMany({
      where: {
        OR: [{ membresDeportes: { array_contains: membre } }, { rapporteurs: { array_contains: membre } }],
      },
      select: {
        nominationFileId: true,
        version: {
          select: { officialReport: { select: { id: true, ordreDuJour: { select: { sessionId: true } } } } },
        },
      } satisfies Prisma.OfficialReportNominationFileSelect,
    });

    // a report holding a draft carries a file twice, and it is invalidated once
    const reports = new Map<string, { nominationFileIds: Set<string>; sessionId: string }>();
    for (const { nominationFileId, version } of reportFiles) {
      const sessionId = version.officialReport.ordreDuJour?.sessionId;
      if (!nominationFileId || !sessionId) continue;

      const report = reports.get(version.officialReport.id) ?? { nominationFileIds: new Set(), sessionId };
      reports.set(version.officialReport.id, {
        ...report,
        nominationFileIds: report.nominationFileIds.add(nominationFileId),
      });
    }

    const files = new Map<string, FoundDocsNominationFiles['items'][number]>();
    for (const [sessionId, sessionReports] of Map.groupBy(reports.values(), ({ sessionId }) => sessionId)) {
      const { items } = await this.docsNominationFilesFinder.find({
        ids: [...new Set(sessionReports.flatMap(({ nominationFileIds }) => [...nominationFileIds]))],
        sessionId,
      });
      for (const item of items) files.set(item.id, item);
    }

    // a draft naming the membre as its président de séance, its secrétaire de séance or present is printed again under their
    // new name, propositions aside; the titre de déport is printed in the propositions only
    const drafts =
      change === 'NAME'
        ? await this.db.tx.officialReportVersion.findMany({
            distinct: ['officialReportId'],
            select: { officialReportId: true } satisfies Prisma.OfficialReportVersionSelect,
            where: {
              OR: [
                { presidentDeSeanceId: userId },
                { secretaireDeSeanceId: userId },
                { membres: { some: { isAbsent: false, membreId: userId } } },
              ],
              status: 'DRAFT',
            },
          })
        : [];

    const officialReportIds = new Set([
      ...reports.keys(),
      ...drafts.map(({ officialReportId }) => officialReportId),
    ]);
    return [...officialReportIds].map((officialReportId) => ({
      type: 'MembreRenamed',
      id: officialReportId,
      payload: {
        change,
        userId,
        files: [...(reports.get(officialReportId)?.nominationFileIds ?? [])].flatMap((nominationFileId) => {
          const file = files.get(nominationFileId);
          if (!file) return [];

          return [
            {
              membresDeportes: namedMembresOf(file.membresDeportes),
              nominationFileId,
              rapporteurs: namedMembresOf(file.rapporteurs),
            },
          ];
        }),
      },
    }));
  }

  /**
   * the two documents write the very same sentence for a file: which one the report carries once
   * they part ways is the reader's call, and the block waits for it.
   */
  private async mapOrdreDuJourFileBlockEdited(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourFileBlockEdited' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const { ordreDuJourId, nominationFileId } = query.invalidation.payload;

    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: ordreDuJourId, officialReportId: { not: null } },
      select: {
        officialReportId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            status: true,
            nominationFiles: { select: { htmlEdited: true }, where: { nominationFileId } },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    if (!ordreDuJour?.officialReportId) return [];

    // the sentence compared is the one the report keeps once a discard of its draft is done
    await this.db.tx.$queryRawTyped(lockOfficialReportsRawQuery([ordreDuJour.officialReportId]));

    const ordreDuJourHtml =
      ordreDuJourContentOf(ordreDuJour.versions)?.nominationFiles[0]?.htmlEdited ?? null;
    const reportVersionId = await this.officialReportVersionFinder.latest({
      officialReportId: ordreDuJour.officialReportId,
    });
    const reportFile = await this.db.tx.officialReportNominationFile.findFirst({
      where: { versionId: reportVersionId, nominationFileId },
      select: { htmlEdited: true } satisfies Prisma.OfficialReportNominationFileSelect,
    });

    const reportHtml = reportFile?.htmlEdited ?? null;
    if (
      ordreDuJourHtml === reportHtml ||
      (ordreDuJourHtml && reportHtml && readsTheSame(ordreDuJourHtml, reportHtml))
    ) {
      return [];
    }

    return [
      {
        type: 'OrdreDuJourFileBlockEdited',
        id: ordreDuJour.officialReportId,
        payload: { nominationFileId },
      },
    ];
  }

  private async mapOrdreDuJourNominationFilesUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourNominationFilesUpdated' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: query.invalidation.payload.ordreDuJourId, officialReportId: { not: null } },
      select: {
        id: true,
        officialReportId: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { nominationFiles: { select: { nominationFileId: true } }, status: true },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });
    if (!ordreDuJour?.officialReportId) return [];

    const nominationFileIds = (ordreDuJourContentOf(ordreDuJour.versions)?.nominationFiles ?? []).flatMap(
      ({ nominationFileId }) => (isDefined(nominationFileId) ? [nominationFileId] : []),
    );
    const { items } = await this.docsNominationFilesFinder.find({
      ids: nominationFileIds,
      sessionId: ordreDuJour.sessionId,
    });

    return [
      {
        type: 'OrdreDuJourNominationFilesUpdated',
        id: ordreDuJour.officialReportId,
        payload: {
          files: items
            .filter((file): file is typeof file & { outcome: NonNullable<(typeof file)['outcome']> } =>
              isDefined(file.outcome),
            )
            .map((file) => ({
              outcome: file.outcome,
              nominationFileId: file.id,
              membresDeportes: namedMembresOf(file.membresDeportes),
              rapporteurs: namedMembresOf(file.rapporteurs),
            })),
        },
      },
    ];
  }

  private async mapOrdreDuJourDateUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourDateUpdated' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findUnique({
      where: { id: query.invalidation.payload.ordreDuJourId },
      select: { id: true, sessionId: true, officialReportId: true } satisfies Prisma.OrdreDuJourSelect,
    });

    if (!ordreDuJour?.officialReportId) return [];

    return [
      {
        type: 'OrdreDuJourDateUpdated',
        id: ordreDuJour.officialReportId,
        payload: {
          currentDate: query.invalidation.payload.currentDate,
          ordreDuJourId: ordreDuJour.id,
          previousDate: query.invalidation.payload.previousDate,
        },
      },
    ];
  }

  private async mapSessionDateUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'SessionDateUpdated' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { sessionId: query.invalidation.payload.sessionId, officialReportId: { not: null } },
      select: { id: true, sessionId: true, officialReportId: true } satisfies Prisma.OrdreDuJourSelect,
    });

    return ordresDuJour
      .filter((ordreDuJour): ordreDuJour is typeof ordreDuJour & { officialReportId: string } =>
        isDefined(ordreDuJour.officialReportId),
      )
      .map((ordreDuJour) => ({
        type: 'SessionDateUpdated',
        id: ordreDuJour.officialReportId,
        payload: {
          sessionId: ordreDuJour.sessionId,
          currentDate: query.invalidation.payload.currentDate,
          previousDate: query.invalidation.payload.previousDate,
        },
      }));
  }

  private async mapSessionAffectationVersionPublished(query: {
    invalidation: Extract<DocInvalidation, { type: 'SessionAffectationVersionPublished' }>;
  }): Promise<InvalidateOfficialReportCommand[]> {
    const { invalidation } = query;

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { sessionId: invalidation.payload.sessionId, officialReportId: { not: null } },
      select: {
        id: true,
        officialReportId: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { status: true, nominationFiles: { select: { nominationFileId: true } } },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const ordresDuJourWithOfficialReport = ordresDuJour.filter(
      (ordreDuJour): ordreDuJour is typeof ordreDuJour & { officialReportId: string } =>
        isDefined(ordreDuJour.officialReportId),
    );

    if (ordresDuJourWithOfficialReport.length === 0) return [];

    const output: InvalidateOfficialReportCommand[] = [];

    for (const ordreDuJour of ordresDuJourWithOfficialReport) {
      const nominationFileIds = (ordreDuJourContentOf(ordreDuJour.versions)?.nominationFiles ?? []).flatMap(
        ({ nominationFileId }) => (isDefined(nominationFileId) ? [nominationFileId] : []),
      );

      const { items } = await this.docsNominationFilesFinder.find({
        ids: nominationFileIds,
        sessionId: ordreDuJour.sessionId,
      });

      output.push({
        type: 'NominationFilesRapporteursUpdated',
        id: ordreDuJour.officialReportId,
        payload: {
          files: items.map((file) => ({
            nominationFileId: file.id,
            rapporteurs: namedMembresOf(file.rapporteurs),
          })),
        },
      });
    }

    return output;
  }
}
