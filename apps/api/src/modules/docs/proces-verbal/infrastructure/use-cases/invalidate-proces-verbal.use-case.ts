import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockProcesVerbauxRawQuery } from '../../../../../generated/prisma/sql';
import { assertNever } from '../../../../../utils/assert-never';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { propositionOutcomeToDocPropositionOutcome } from '../../../shared/domain/doc-proposition-outcome';
import {
  DocsPropositionsFinder,
  type FoundDocsPropositions,
} from '../../../shared/infrastructure/finders/docs-propositions.finder';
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
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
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

      case 'OrdreDuJourPropositionsUpdated':
        return this.invalidate(await this.mapOrdreDuJourPropositionsUpdated({ invalidation }));

      case 'OrdreDuJourPropositionBlockEdited':
        return this.invalidate(await this.mapOrdreDuJourPropositionBlockEdited({ invalidation }));

      case 'PropositionsOutcomeUpdated':
        return this.invalidate(await this.mapPropositionsOutcomeUpdated({ invalidation }));

      case 'PropositionsDeportsUpdated':
        return this.invalidate(await this.mapPropositionsDeportsUpdated({ invalidation }));

      case 'MembreRenamed':
        return this.invalidate(await this.mapMembreRenamed({ invalidation }));

      // the procès-verbal speaks of the validated version, so a draft edited on it changes nothing until it is
      // validated: its propositions are sent here, its date as an OrdreDuJourDateUpdated by OrdresDuJourService
      case 'OrdreDuJourValidated':
        return this.invalidate(
          await this.mapOrdreDuJourPropositionsUpdated({
            invalidation: { payload: invalidation.payload, type: 'OrdreDuJourPropositionsUpdated' },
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

  private async mapPropositionsOutcomeUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'PropositionsOutcomeUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const propositions = query.invalidation.payload.propositions.flatMap(
      ({ comment, outcome, propositionId }) =>
        isDefined(outcome)
          ? [
              {
                outcome: { comment, value: propositionOutcomeToDocPropositionOutcome(outcome) },
                propositionId,
              },
            ]
          : [],
    );
    if (propositions.length === 0) return [];

    const procesVerbalPropositions = await this.db.tx.procesVerbalProposition.findMany({
      where: { propositionId: { in: propositions.map(({ propositionId }) => propositionId) } },
      select: {
        propositionId: true,
        version: { select: { procesVerbalId: true } },
      } satisfies Prisma.ProcesVerbalPropositionSelect,
    });

    // a procès-verbal holding a draft carries a proposition twice, and it is invalidated once
    const propositionIdsPerProcesVerbal = new Map<string, Set<string | null>>();
    for (const { propositionId, version } of procesVerbalPropositions) {
      const propositionIds = propositionIdsPerProcesVerbal.get(version.procesVerbalId) ?? new Set();
      propositionIdsPerProcesVerbal.set(version.procesVerbalId, propositionIds.add(propositionId));
    }

    return [...propositionIdsPerProcesVerbal].map(([procesVerbalId, propositionIds]) => ({
      type: 'PropositionsOutcomeUpdated',
      id: procesVerbalId,
      payload: {
        propositions: propositions.filter(({ propositionId }) => propositionIds.has(propositionId)),
      },
    }));
  }

  private async mapPropositionsDeportsUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'PropositionsDeportsUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const procesVerbalPropositions = await this.db.tx.procesVerbalProposition.findMany({
      where: { propositionId: { in: [...query.invalidation.payload.propositionIds] } },
      select: {
        propositionId: true,
        version: { select: { procesVerbalId: true } },
      } satisfies Prisma.ProcesVerbalPropositionSelect,
    });
    if (procesVerbalPropositions.length === 0) return [];

    const { items } = await this.docsPropositionsFinder.find({
      ids: [...new Set(procesVerbalPropositions.flatMap(({ propositionId }) => propositionId ?? []))],
      sessionId: query.invalidation.payload.sessionId,
    });

    // a procès-verbal holding a draft carries a proposition twice, and it is invalidated once
    const propositionIdsPerProcesVerbal = Map.groupBy(
      procesVerbalPropositions,
      ({ version }) => version.procesVerbalId,
    )
      .entries()
      .map(
        ([procesVerbalId, propositions]) =>
          [procesVerbalId, new Set(propositions.map((f) => f.propositionId))] as const,
      );

    return [...propositionIdsPerProcesVerbal].map(([procesVerbalId, propositionIds]) => ({
      type: 'PropositionsDeportsUpdated',
      id: procesVerbalId,
      payload: {
        propositions: items
          .filter(({ id }) => propositionIds.has(id))
          .map((proposition) => ({
            membresDeportes: namedMembresOf(proposition.membresDeportes),
            propositionId: proposition.id,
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
    const procesVerbalPropositions = await this.db.tx.procesVerbalProposition.findMany({
      where: {
        OR: [{ membresDeportes: { array_contains: membre } }, { rapporteurs: { array_contains: membre } }],
      },
      select: {
        propositionId: true,
        version: {
          select: { procesVerbal: { select: { id: true, ordreDuJour: { select: { sessionId: true } } } } },
        },
      } satisfies Prisma.ProcesVerbalPropositionSelect,
    });

    // a procès-verbal holding a draft carries a proposition twice, and it is invalidated once
    const procesVerbaux = new Map<string, { propositionIds: Set<string>; sessionId: string }>();
    for (const { propositionId, version } of procesVerbalPropositions) {
      const sessionId = version.procesVerbal.ordreDuJour?.sessionId;
      if (!propositionId || !sessionId) continue;

      const procesVerbal = procesVerbaux.get(version.procesVerbal.id) ?? {
        propositionIds: new Set(),
        sessionId,
      };
      procesVerbaux.set(version.procesVerbal.id, {
        ...procesVerbal,
        propositionIds: procesVerbal.propositionIds.add(propositionId),
      });
    }

    const propositions = new Map<string, FoundDocsPropositions['items'][number]>();
    for (const [sessionId, sessionProcesVerbaux] of Map.groupBy(
      procesVerbaux.values(),
      ({ sessionId }) => sessionId,
    )) {
      const { items } = await this.docsPropositionsFinder.find({
        ids: [...new Set(sessionProcesVerbaux.flatMap(({ propositionIds }) => [...propositionIds]))],
        sessionId,
      });
      for (const item of items) propositions.set(item.id, item);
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
        propositions: [...(procesVerbaux.get(procesVerbalId)?.propositionIds ?? [])].flatMap(
          (propositionId) => {
            const proposition = propositions.get(propositionId);
            if (!proposition) return [];

            return [
              {
                membresDeportes: namedMembresOf(proposition.membresDeportes),
                propositionId,
                rapporteurs: namedMembresOf(proposition.rapporteurs),
              },
            ];
          },
        ),
      },
    }));
  }

  /**
   * the two documents write the very same sentence for a proposition: which one the procès-verbal carries once
   * they part ways is the reader's call, and the block waits for it.
   */
  private async mapOrdreDuJourPropositionBlockEdited(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourPropositionBlockEdited' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const { ordreDuJourId, propositionId } = query.invalidation.payload;

    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: ordreDuJourId, procesVerbalId: { not: null } },
      select: {
        procesVerbalId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            status: true,
            propositions: { select: { htmlEdited: true }, where: { propositionId } },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    if (!ordreDuJour?.procesVerbalId) return [];

    // the sentence compared is the one the procès-verbal keeps once a discard of its draft is done
    await this.db.tx.$queryRawTyped(lockProcesVerbauxRawQuery([ordreDuJour.procesVerbalId]));

    const ordreDuJourHtml = ordreDuJourContentOf(ordreDuJour.versions)?.propositions[0]?.htmlEdited ?? null;
    const procesVerbalVersionId = await this.procesVerbalVersionFinder.latest({
      procesVerbalId: ordreDuJour.procesVerbalId,
    });
    const procesVerbalProposition = await this.db.tx.procesVerbalProposition.findFirst({
      where: { versionId: procesVerbalVersionId, propositionId },
      select: { htmlEdited: true } satisfies Prisma.ProcesVerbalPropositionSelect,
    });

    const procesVerbalHtml = procesVerbalProposition?.htmlEdited ?? null;
    if (
      ordreDuJourHtml === procesVerbalHtml ||
      (ordreDuJourHtml && procesVerbalHtml && readsTheSame(ordreDuJourHtml, procesVerbalHtml))
    ) {
      return [];
    }

    return [
      {
        type: 'OrdreDuJourPropositionBlockEdited',
        id: ordreDuJour.procesVerbalId,
        payload: { propositionId },
      },
    ];
  }

  private async mapOrdreDuJourPropositionsUpdated(query: {
    invalidation: Extract<DocInvalidation, { type: 'OrdreDuJourPropositionsUpdated' }>;
  }): Promise<InvalidateProcesVerbalCommand[]> {
    const ordreDuJour = await this.db.tx.ordreDuJour.findFirst({
      where: { id: query.invalidation.payload.ordreDuJourId, procesVerbalId: { not: null } },
      select: {
        id: true,
        procesVerbalId: true,
        sessionId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { propositions: { select: { propositionId: true } }, status: true },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });
    if (!ordreDuJour?.procesVerbalId) return [];

    const propositionIds = (ordreDuJourContentOf(ordreDuJour.versions)?.propositions ?? []).flatMap(
      ({ propositionId }) => (isDefined(propositionId) ? [propositionId] : []),
    );
    const { items } = await this.docsPropositionsFinder.find({
      ids: propositionIds,
      sessionId: ordreDuJour.sessionId,
    });

    return [
      {
        type: 'OrdreDuJourPropositionsUpdated',
        id: ordreDuJour.procesVerbalId,
        payload: {
          propositions: items
            .filter(
              (
                proposition,
              ): proposition is typeof proposition & {
                outcome: NonNullable<(typeof proposition)['outcome']>;
              } => isDefined(proposition.outcome),
            )
            .map((proposition) => ({
              outcome: proposition.outcome,
              propositionId: proposition.id,
              membresDeportes: namedMembresOf(proposition.membresDeportes),
              rapporteurs: namedMembresOf(proposition.rapporteurs),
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
          select: { status: true, propositions: { select: { propositionId: true } } },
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
      const propositionIds = (ordreDuJourContentOf(ordreDuJour.versions)?.propositions ?? []).flatMap(
        ({ propositionId }) => (isDefined(propositionId) ? [propositionId] : []),
      );

      const { items } = await this.docsPropositionsFinder.find({
        ids: propositionIds,
        sessionId: ordreDuJour.sessionId,
      });

      output.push({
        type: 'PropositionsRapporteursUpdated',
        id: ordreDuJour.procesVerbalId,
        payload: {
          propositions: items.map((proposition) => ({
            propositionId: proposition.id,
            rapporteurs: namedMembresOf(proposition.rapporteurs),
          })),
        },
      });
    }

    return output;
  }
}
