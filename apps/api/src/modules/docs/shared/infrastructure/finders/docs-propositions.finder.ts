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
  DOC_PROPOSITION_OUTCOMES,
  docPropositionOutcomeLabel,
  propositionOutcomeToDocPropositionOutcome,
} from '../../domain/doc-proposition-outcome';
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
    const found = await this.sessions.internalFindNominationFiles({
      ids: query.ids,
      sessionId: query.sessionId,
    });

    return { items: await this.withDocsOutcomes(found, query) };
  }

  /** the name each document prints today for the magistrat of a proposition, by proposition id */
  async magistratNames(query: {
    ids: readonly string[];
    sessionId: string;
  }): Promise<ReadonlyMap<string, string>> {
    if (query.ids.length === 0) return new Map();

    const { items } = await this.sessions.internalFindNominationFiles(query);
    return new Map(items.map((proposition) => [proposition.id, proposition.magistrat.name]));
  }

  @Transactional()
  async findForOrdreDuJour(query: { sessionId: string }): Promise<FoundOrdreDuJourPropositions> {
    const found = await this.sessions.internalFindNominationFiles({ sessionId: query.sessionId });

    const actedPropositions = await this.actedPropositionsFinder.find({
      propositionIds: new Set(found.items.map(({ id }) => id)),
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
          actedPropositions.has(id) ? [{ id, reason: 'RESTITUE' as const }] : [],
        ),
        ...found.unidentifiedIds.map((id) => ({ id, reason: 'UNIDENTIFIED' as const })),
      ],
    };
  }

  private async withDocsOutcomes(
    found: InternalFoundOrdreDuJourPropositions,
    query: { formation?: FormationEnum; sessionId: string },
  ): Promise<FoundDocsPropositions['items']> {
    const items = found.items as FoundDocsPropositions['items'];
    if (items.length === 0) return [];

    const formation =
      query.formation ?? (await this.sessions.internalGetSessionFormation({ sessionId: query.sessionId }));

    return items.map((proposition) => {
      if (!proposition.outcome) return proposition;

      proposition.outcome.value = propositionOutcomeToDocPropositionOutcome(proposition.outcome.value);
      proposition.outcome.label = docPropositionOutcomeLabel({
        formation,
        outcome: proposition.outcome.value,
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
      where: { id: { in: [...query.ordreDuJourIds] } },
      select: {
        id: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            propositions: {
              where: { propositionId: { not: null } },
              select: { propositionId: true },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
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
            value: z.enum(DOC_PROPOSITION_OUTCOMES),
            label: z.string(),
            comment: z.string().nullable(),
          })
          .nullable(),

        magistrat: z.object({
          id: z.string(),
          externalId: z.number().int().gt(0),
          name: z.string(),
          poste: z.object({
            grade: z.enum(GradeEnum),
            label: z.string(),
            fonctionId: z.string().nullable(),
            juridictionId: z.string().nullable(),
          }),
        }),

        targetPoste: z.object({
          grade: z.enum(GradeEnum),
          label: z.string(),
          fonctionId: z.string().nullable(),
          juridictionId: z.string().nullable(),
        }),
      }),
    ),
  }),
) {}

export const ORDRE_DU_JOUR_INELIGIBILITY_REASONS = ['RESTITUE', 'UNIDENTIFIED'] as const;

/** what the ordre du jour propositions selection shows, not what the documents print */
export class FoundOrdreDuJourPropositions extends createZodDto(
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
