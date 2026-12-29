import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockProcesVerbauxRawQuery } from '../../../../../generated/prisma/sql';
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
import { InvalidateProcesVerbalCommand } from '../../domain/proces-verbal-types';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { ProcesVerbalRepository } from '../repositories/proces-verbal.repository';

@Injectable()
export class InvalidateProcesVerbalUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly procesVerbalRepository: ProcesVerbalRepository,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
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

      // the procès-verbal speaks of the validated version, so a draft edited on it changes nothing until it is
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

  private async invalidate(commands: readonly InvalidateProcesVerbalCommand[]): Promise<void> {
    if (commands.length === 0) return;

    // a discard of the draft either sees this update or is followed by it, never in between
    await this.db.tx.$queryRawTyped(lockProcesVerbauxRawQuery(commands.map(({ id }) => id)));

    for (const command of commands) {
      const procesVerbal = await this.procesVerbalRepository
        .find({ actorId: null, id: command.id })
        .catch((error: unknown) => {
          if (error instanceof NotFoundException) return null;
          throw error;
        });

      if (!procesVerbal) continue;

      procesVerbal.invalidate(command);
      await this.procesVerbalRepository.persist(procesVerbal);
    }
  }

  private async mapNominationFilesOutcomeUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'NominationFilesOutcomeUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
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

    const procesVerbalFiles = await this.db.tx.procesVerbalNominationFile.findMany({
      where: { nominationFileId: { in: files.map(({ nominationFileId }) => nominationFileId) } },
      select: {
        nominationFileId: true,
        version: { select: { procesVerbalId: true } },
      } satisfies Prisma.ProcesVerbalNominationFileSelect,
    });

    // a procès-verbal holding a draft carries a file twice, and it is invalidated once
    const nominationFileIdsPerProcesVerbal = new Map<string, Set<string | null>>();
    for (const { nominationFileId, version } of procesVerbalFiles) {
      const nominationFileIds = nominationFileIdsPerProcesVerbal.get(version.procesVerbalId) ?? new Set();
      nominationFileIdsPerProcesVerbal.set(version.procesVerbalId, nominationFileIds.add(nominationFileId));
    }

    return [...nominationFileIdsPerProcesVerbal].map(([procesVerbalId, nominationFileIds]) => ({
      type: 'NominationFilesOutcomeUpdated',
      id: procesVerbalId,
      payload: { files: files.filter(({ nominationFileId }) => nominationFileIds.has(nominationFileId)) },
    }));
  }

  private async mapNominationFilesDeportsUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'NominationFilesDeportsUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const procesVerbalFiles = await this.db.tx.procesVerbalNominationFile.findMany({
      where: { nominationFileId: { in: [...query.invalidation.payload.nominationFileIds] } },
      select: {
        nominationFileId: true,
        version: { select: { procesVerbalId: true } },
      } satisfies Prisma.ProcesVerbalNominationFileSelect,
    });
    if (procesVerbalFiles.length === 0) return [];

    const { items } = await this.docsNominationFilesFinder.find({
      ids: [...new Set(procesVerbalFiles.flatMap(({ nominationFileId }) => nominationFileId ?? []))],
      sessionId: query.invalidation.payload.sessionId,
    });

    // a procès-verbal holding a draft carries a file twice, and it is invalidated once
    const nominationFileIdsPerProcesVerbal = Map.groupBy(
      procesVerbalFiles,
      ({ version }) => version.procesVerbalId,
    )
      .entries()
      .map(
        ([procesVerbalId, files]) => [procesVerbalId, new Set(files.map((f) => f.nominationFileId))] as const,
      );

    return [...nominationFileIdsPerProcesVerbal].map(([procesVerbalId, nominationFileIds]) => ({
      type: 'NominationFilesDeportsUpdated',
      id: procesVerbalId,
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
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const { change, userId } = query.invalidation.payload;
    const membre = [{ id: userId }];
    const procesVerbalFiles = await this.db.tx.procesVerbalNominationFile.findMany({
      where: {
        OR: [{ membresDeportes: { array_contains: membre } }, { rapporteurs: { array_contains: membre } }],
      },
      select: {
        nominationFileId: true,
        version: {
          select: { procesVerbal: { select: { id: true, ordreDuJour: { select: { sessionId: true } } } } },
        },
      } satisfies Prisma.ProcesVerbalNominationFileSelect,
    });

    // a procès-verbal holding a draft carries a file twice, and it is invalidated once
    const procesVerbaux = new Map<string, { nominationFileIds: Set<string>; sessionId: string }>();
    for (const { nominationFileId, version } of procesVerbalFiles) {
      const sessionId = version.procesVerbal.ordreDuJour?.sessionId;
      if (!nominationFileId || !sessionId) continue;

      const procesVerbal = procesVerbaux.get(version.procesVerbal.id) ?? {
        nominationFileIds: new Set(),
        sessionId,
      };
      procesVerbaux.set(version.procesVerbal.id, {
        ...procesVerbal,
        nominationFileIds: procesVerbal.nominationFileIds.add(nominationFileId),
      });
    }

    const files = new Map<string, FoundDocsNominationFiles['items'][number]>();
    for (const [sessionId, sessionProcesVerbaux] of Map.groupBy(
      procesVerbaux.values(),
      ({ sessionId }) => sessionId,
    )) {
      const { items } = await this.docsNominationFilesFinder.find({
        ids: [...new Set(sessionProcesVerbaux.flatMap(({ nominationFileIds }) => [...nominationFileIds]))],
        sessionId,
      });
      for (const item of items) files.set(item.id, item);
    }

    // a draft naming the membre as its président de séance, its secrétaire de séance or present is printed again under their
    // new name, propositions aside; the titre de déport is printed in the propositions only
    const drafts =
      change === 'NAME'
        ? await this.db.tx.procesVerbalVersion.findMany({
            distinct: ['procesVerbalId'],
            select: { procesVerbalId: true } satisfies Prisma.ProcesVerbalVersionSelect,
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

    const procesVerbalIds = new Set([
      ...procesVerbaux.keys(),
      ...drafts.map(({ procesVerbalId }) => procesVerbalId),
    ]);
    return [...procesVerbalIds].map((procesVerbalId) => ({
      type: 'MembreRenamed',
      id: procesVerbalId,
      payload: {
        change,
        userId,
        files: [...(procesVerbaux.get(procesVerbalId)?.nominationFileIds ?? [])].flatMap(
          (nominationFileId) => {
            const file = files.get(nominationFileId);
            if (!file) return [];

            return [
              {
                membresDeportes: namedMembresOf(file.membresDeportes),
                nominationFileId,
                rapporteurs: namedMembresOf(file.rapporteurs),
              },
            ];
          },
        ),
      },
    }));
  }

  /**
   * the two documents write the very same sentence for a file: which one the procès-verbal carries once
   * they part ways is the reader's call, and the block waits for it.
   */
  private async mapOrdreDuJourFileBlockEdited(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourFileBlockEdited' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const { ordreDuJourId, nominationFileId } = query.invalidation.payload;

    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: ordreDuJourId, procesVerbalId: { not: null } },
      select: {
        procesVerbalId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            status: true,
            nominationFiles: { select: { htmlEdited: true }, where: { nominationFileId } },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    if (!ordreDuJour?.procesVerbalId) return [];

    // the sentence compared is the one the procès-verbal keeps once a discard of its draft is done
    await this.db.tx.$queryRawTyped(lockProcesVerbauxRawQuery([ordreDuJour.procesVerbalId]));

    const ordreDuJourHtml =
      ordreDuJourContentOf(ordreDuJour.versions)?.nominationFiles[0]?.htmlEdited ?? null;
    const procesVerbalVersionId = await this.procesVerbalVersionFinder.latest({
      procesVerbalId: ordreDuJour.procesVerbalId,
    });
    const procesVerbalFile = await this.db.tx.procesVerbalNominationFile.findFirst({
      where: { versionId: procesVerbalVersionId, nominationFileId },
      select: { htmlEdited: true } satisfies Prisma.ProcesVerbalNominationFileSelect,
    });

    const procesVerbalHtml = procesVerbalFile?.htmlEdited ?? null;
    if (
      ordreDuJourHtml === procesVerbalHtml ||
      (ordreDuJourHtml && procesVerbalHtml && readsTheSame(ordreDuJourHtml, procesVerbalHtml))
    ) {
      return [];
    }

    return [
      {
        type: 'OrdreDuJourFileBlockEdited',
        id: ordreDuJour.procesVerbalId,
        payload: { nominationFileId },
      },
    ];
  }

  private async mapOrdreDuJourNominationFilesUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourNominationFilesUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: query.invalidation.payload.ordreDuJourId, procesVerbalId: { not: null } },
      select: {
        id: true,
        procesVerbalId: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { nominationFiles: { select: { nominationFileId: true } }, status: true },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });
    if (!ordreDuJour?.procesVerbalId) return [];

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
        id: ordreDuJour.procesVerbalId,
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
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findUnique({
      where: { id: query.invalidation.payload.ordreDuJourId },
      select: { id: true, sessionId: true, procesVerbalId: true } satisfies Prisma.OrdreDuJourSelect,
    });

    if (!ordreDuJour?.procesVerbalId) return [];

    return [
      {
        type: 'OrdreDuJourDateUpdated',
        id: ordreDuJour.procesVerbalId,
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
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { sessionId: query.invalidation.payload.sessionId, procesVerbalId: { not: null } },
      select: { id: true, sessionId: true, procesVerbalId: true } satisfies Prisma.OrdreDuJourSelect,
    });

    return ordresDuJour
      .filter((ordreDuJour): ordreDuJour is typeof ordreDuJour & { procesVerbalId: string } =>
        isDefined(ordreDuJour.procesVerbalId),
      )
      .map((ordreDuJour) => ({
        type: 'SessionDateUpdated',
        id: ordreDuJour.procesVerbalId,
        payload: {
          sessionId: ordreDuJour.sessionId,
          currentDate: query.invalidation.payload.currentDate,
          previousDate: query.invalidation.payload.previousDate,
        },
      }));
  }

  private async mapSessionAffectationVersionPublished(query: {
    invalidation: Extract<DocInvalidation, { type: 'SessionAffectationVersionPublished' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const { invalidation } = query;

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { sessionId: invalidation.payload.sessionId, procesVerbalId: { not: null } },
      select: {
        id: true,
        procesVerbalId: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { status: true, nominationFiles: { select: { nominationFileId: true } } },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const ordresDuJourWithProcesVerbal = ordresDuJour.filter(
      (ordreDuJour): ordreDuJour is typeof ordreDuJour & { procesVerbalId: string } =>
        isDefined(ordreDuJour.procesVerbalId),
    );

    if (ordresDuJourWithProcesVerbal.length === 0) return [];

    const output: InvalidateProcesVerbalCommand[] = [];

    for (const ordreDuJour of ordresDuJourWithProcesVerbal) {
      const nominationFileIds = (ordreDuJourContentOf(ordreDuJour.versions)?.nominationFiles ?? []).flatMap(
        ({ nominationFileId }) => (isDefined(nominationFileId) ? [nominationFileId] : []),
      );

      const { items } = await this.docsNominationFilesFinder.find({
        ids: nominationFileIds,
        sessionId: ordreDuJour.sessionId,
      });

      output.push({
        type: 'NominationFilesRapporteursUpdated',
        id: ordreDuJour.procesVerbalId,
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
