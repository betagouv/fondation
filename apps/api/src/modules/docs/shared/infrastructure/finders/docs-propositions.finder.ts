import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import type { InternalFoundOrdreDuJourPropositions } from '../../../../session/transparence/infrastructure/queries/internal-find-docs-propositions.query';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GenderEnum } from '../../../../shared/gender.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import {
  DOC_ISSUES_PROPOSITION,
  docIssuePropositionLabel,
  issuePropositionToDocIssueProposition,
} from '../../domain/doc-issue-proposition';
import { ORDRE_DU_JOUR_CONTENT_VERSIONS, ordreDuJourContentOf } from '../ordre-du-jour-content';

import { ActedPropositionsFinder } from './acted-propositions.finder';

@Injectable()
export class DocsPropositionsFinder {
  constructor(
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,

    private readonly actedPropositionsFinder: ActedPropositionsFinder,

    private readonly db: Db,
  ) {}

  @Transactional()
  async find(query: {
    formation?: FormationEnum;
    ids?: readonly string[];
    sessionId: string;
  }): Promise<FoundDocsPropositions> {
    const found = await this.sessions.internalFindPropositions({
      ids: query.ids,
      sessionId: query.sessionId,
    });

    return { items: await this.withDocsIssues(found, query) };
  }

  async magistratNames(query: {
    ids: readonly string[];
    sessionId: string;
  }): Promise<ReadonlyMap<string, string>> {
    if (query.ids.length === 0) return new Map();

    const { items } = await this.sessions.internalFindPropositions(query);
    return new Map(items.map((proposition) => [proposition.id, proposition.magistrat.name]));
  }

  @Transactional()
  async findForOrdreDuJour(query: { sessionId: string }): Promise<FoundOrdreDuJourPropositions> {
    const found = await this.sessions.internalFindPropositions({ sessionId: query.sessionId });

    const actedPropositions = await this.actedPropositionsFinder.find({
      propositionIds: new Set(found.items.map(({ id }) => id)),
    });

    return {
      ineligible: [
        ...found.items.flatMap(({ id }) =>
          actedPropositions.has(id) ? [{ id, reason: 'RESTITUE' as const }] : [],
        ),
        ...found.unidentifiedIds.map((id) => ({ id, reason: 'UNIDENTIFIED' as const })),
      ],
      items: found.items.map(({ id, magistrat, number, rapporteurs }) => ({
        id,
        magistrat: { name: magistrat.fullName },
        number,
        rapporteurs: rapporteurs.map((rapporteur) => ({ id: rapporteur.id })),
      })),
    };
  }

  private async withDocsIssues(
    found: InternalFoundOrdreDuJourPropositions,
    query: { formation?: FormationEnum; sessionId: string },
  ): Promise<FoundDocsPropositions['items']> {
    const items = found.items as FoundDocsPropositions['items'];
    if (items.length === 0) return [];

    const formation =
      query.formation ?? (await this.sessions.internalGetSessionFormation({ sessionId: query.sessionId }));

    return items.map((proposition) => {
      if (!proposition.issue) return proposition;

      proposition.issue.value = issuePropositionToDocIssueProposition(proposition.issue.value);
      proposition.issue.label = docIssuePropositionLabel({
        formation,
        issue: proposition.issue.value,
      });
      return proposition;
    });
  }

  @Transactional()
  async findByOrdreDuJourIds(query: {
    ignoreProcesVerbalId?: string;
    ordreDuJourIds: Set<string>;
  }): Promise<FoundDocsPropositions> {
    const ordreDuJourList = await this.db.tx.ordreDuJour.findMany({
      select: {
        id: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            propositions: {
              select: { propositionId: true },
              where: { propositionId: { not: null } },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: { in: [...query.ordreDuJourIds] } },
    });

    const bySessionId = Map.groupBy(ordreDuJourList, (x) => x.sessionId);

    const allItems: FoundDocsPropositions['items'] = [];
    for (const [sessionId, list] of bySessionId) {
      const { items } = await this.find({
        ids: list.flatMap(
          (x): string[] =>
            ordreDuJourContentOf(x.versions)?.propositions.map(({ propositionId }) => propositionId!) ?? [],
        ),
        sessionId,
      });

      allItems.push(...items);
    }

    return { items: allItems };
  }
}

export class FoundDocsPropositions extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        /** in protocol order */
        membresDeportes: z.array(z.object({ fullTitledName: z.string(), id: z.string() })),
        number: z.number(),
        rapporteurs: z.array(
          z.object({
            firstName: z.string(),
            fullTitledName: z.string(),
            gender: z.enum(GenderEnum),
            id: z.string(),
            lastName: z.string(),
          }),
        ),

        issue: z
          .object({
            comment: z.string().nullable(),
            label: z.string(),
            value: z.enum(DOC_ISSUES_PROPOSITION),
          })
          .nullable(),

        magistrat: z.object({
          externalId: z.number().int().gt(0),
          id: z.string(),
          name: z.string(),
          poste: z.object({
            fonctionId: z.string().nullable(),
            grade: z.enum(GradeEnum),
            juridictionId: z.string().nullable(),
            label: z.string(),
          }),
        }),

        targetPoste: z.object({
          fonctionId: z.string().nullable(),
          grade: z.enum(GradeEnum),
          juridictionId: z.string().nullable(),
          label: z.string(),
        }),
      }),
    ),
  }),
) {}

export const ORDRE_DU_JOUR_INELIGIBILITY_REASONS = ['RESTITUE', 'UNIDENTIFIED'] as const;

/** what the ordre du jour propositions selection shows, not what the documents print */
export class FoundOrdreDuJourPropositions extends createZodDto(
  z.object({
    ineligible: z.array(
      z.object({
        id: z.uuid(),
        reason: z.enum(ORDRE_DU_JOUR_INELIGIBILITY_REASONS),
      }),
    ),
    items: z.array(
      z.object({
        id: z.string(),
        magistrat: z.object({ name: z.string() }),
        number: z.number(),
        /** the published rapporteurs: the ordre du jour prints none without a publication */
        rapporteurs: z.array(z.object({ id: z.string() })),
      }),
    ),
  }),
) {}
