import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import type { InternalFoundOrdreDuJourNominationFiles } from '../../../../session/transparence/infrastructure/queries/internal-find-docs-nomination-files.query';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GenderEnum } from '../../../../shared/gender.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import {
  DOC_NOMINATION_FILE_OUTCOMES,
  docNominationFileOutcomeLabel,
  nominationFileOutcomeToDocNominationFileOutcome,
} from '../../domain/doc-nomination-file-outcome';
import { ORDRE_DU_JOUR_CONTENT_VERSIONS, ordreDuJourContentOf } from '../ordre-du-jour-content';

import { ActedNominationFilesFinder } from './acted-nomination-files.finder';

@Injectable()
export class DocsNominationFilesFinder {
  constructor(
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,

    private readonly actedNominationFilesFinder: ActedNominationFilesFinder,

    private readonly db: Db,
  ) {}

  @Transactional()
  async find(query: {
    formation?: FormationEnum;
    ids?: readonly string[];
    sessionId: string;
  }): Promise<FoundDocsNominationFiles> {
    const found = await this.sessions.internalFindNominationFiles({
      ids: query.ids,
      sessionId: query.sessionId,
    });

    return { items: await this.withDocsOutcomes(found, query) };
  }

  /** the name each document prints today for the magistrat of a nomination file, by nomination file id */
  async magistratNames(query: {
    ids: readonly string[];
    sessionId: string;
  }): Promise<ReadonlyMap<string, string>> {
    if (query.ids.length === 0) return new Map();

    const { items } = await this.sessions.internalFindNominationFiles(query);
    return new Map(items.map((file) => [file.id, file.magistrat.name]));
  }

  @Transactional()
  async findForOrdreDuJour(query: { sessionId: string }): Promise<FoundOrdreDuJourNominationFiles> {
    const found = await this.sessions.internalFindNominationFiles({ sessionId: query.sessionId });

    const actedNominationFiles = await this.actedNominationFilesFinder.find({
      fileIds: new Set(found.items.map(({ id }) => id)),
    });

    return {
      items: found.items.map(({ id, magistrat, number, rapporteurs }) => ({
        id,
        magistrat: { name: magistrat.fullName },
        number,
        rapporteurs: rapporteurs.map((rapporteur) => ({ id: rapporteur.id })),
      })),
      ineligible: [
        ...found.items.flatMap(({ id }) =>
          actedNominationFiles.has(id) ? [{ id, reason: 'REPORTED' as const }] : [],
        ),
        ...found.unidentifiedIds.map((id) => ({ id, reason: 'UNIDENTIFIED' as const })),
      ],
    };
  }

  private async withDocsOutcomes(
    found: InternalFoundOrdreDuJourNominationFiles,
    query: { formation?: FormationEnum; sessionId: string },
  ): Promise<FoundDocsNominationFiles['items']> {
    const items = found.items as FoundDocsNominationFiles['items'];
    if (items.length === 0) return [];

    const formation =
      query.formation ?? (await this.sessions.internalGetSessionFormation({ sessionId: query.sessionId }));

    return items.map((file) => {
      if (!file.outcome) return file;

      file.outcome.value = nominationFileOutcomeToDocNominationFileOutcome(file.outcome.value);
      file.outcome.label = docNominationFileOutcomeLabel({ formation, outcome: file.outcome.value });
      return file;
    });
  }

  @Transactional()
  async findByOrdreDuJourIds(query: {
    ignoreOfficialReportId?: string;
    ordreDuJourIds: Set<string>;
  }): Promise<FoundDocsNominationFiles> {
    const ordreDuJourList = await this.db.tx.ordreDuJour.findMany({
      where: { id: { in: [...query.ordreDuJourIds] } },
      select: {
        id: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            nominationFiles: {
              where: { nominationFileId: { not: null } },
              select: { nominationFileId: true },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const bySessionId = Map.groupBy(ordreDuJourList, (x) => x.sessionId);

    const allItems: FoundDocsNominationFiles['items'] = [];
    for (const [sessionId, list] of bySessionId) {
      const { items } = await this.find({
        ids: list.flatMap(
          (x): string[] =>
            ordreDuJourContentOf(x.versions)?.nominationFiles.map(
              ({ nominationFileId }) => nominationFileId!,
            ) ?? [],
        ),
        sessionId,
      });

      allItems.push(...items);
    }

    return { items: allItems };
  }
}

export class FoundDocsNominationFiles extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        number: z.number(),
        rapporteurs: z.array(
          z.object({
            id: z.string(),
            gender: z.enum(GenderEnum),
            firstName: z.string(),
            lastName: z.string(),
            fullTitledName: z.string(),
          }),
        ),
        /** in protocol order */
        membresDeportes: z.array(z.object({ id: z.string(), fullTitledName: z.string() })),

        outcome: z
          .object({
            value: z.enum(DOC_NOMINATION_FILE_OUTCOMES),
            label: z.string(),
            comment: z.string().nullable(),
          })
          .nullable(),

        magistrat: z.object({
          id: z.string(),
          externalId: z.number().int().gt(0),
          name: z.string(),
          position: z.object({
            grade: z.enum(GradeEnum),
            label: z.string(),
            functionId: z.string().nullable(),
            juridictionId: z.string().nullable(),
          }),
        }),

        targetPosition: z.object({
          grade: z.enum(GradeEnum),
          label: z.string(),
          functionId: z.string().nullable(),
          juridictionId: z.string().nullable(),
        }),
      }),
    ),
  }),
) {}

export const ORDRE_DU_JOUR_INELIGIBILITY_REASONS = ['REPORTED', 'UNIDENTIFIED'] as const;

/** what the ordre du jour files selection shows, not what the documents print */
export class FoundOrdreDuJourNominationFiles extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        number: z.number(),
        magistrat: z.object({ name: z.string() }),
        /** the published rapporteurs: the ordre du jour prints none without a publication */
        rapporteurs: z.array(z.object({ id: z.string() })),
      }),
    ),
    ineligible: z.array(
      z.object({
        id: z.uuid(),
        reason: z.enum(ORDRE_DU_JOUR_INELIGIBILITY_REASONS),
      }),
    ),
  }),
) {}
