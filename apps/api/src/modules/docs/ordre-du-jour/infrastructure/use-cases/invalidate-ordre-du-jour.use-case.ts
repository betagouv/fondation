import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery } from '../../../../../generated/prisma/sql';
import { assertNever } from '../../../../../utils/assert-never';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { DocsPropositionsFinder } from '../../../shared/infrastructure/finders/docs-propositions.finder';
import { namedMembresOf } from '../../../shared/infrastructure/named-membres';
import { OrdreDuJourRepository } from '../repositories/ordre-du-jour.repository';

@Injectable()
export class InvalidateOrdresDuJourUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
    private readonly ordreDuJourRepository: OrdreDuJourRepository,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'SessionAffectationVersionPublished':
        return this.updateSessionOrdresDuJourRapporteurs(invalidation);

      case 'MembreRenamed':
        return this.followRenamedMembre(invalidation);

      case 'OrdreDuJourDateUpdated':
      case 'OrdreDuJourPropositionBlockEdited':
      case 'OrdreDuJourPropositionsUpdated':
      case 'OrdreDuJourValidated':
      case 'PropositionsOutcomeUpdated':
      case 'PropositionsDeportsUpdated':
      case 'SessionDateUpdated':
        return;

      default:
        return assertNever(invalidation);
    }
  }

  private async updateSessionOrdresDuJourRapporteurs(
    invalidation: Extract<DocInvalidation, { type: 'SessionAffectationVersionPublished' }>,
  ): Promise<void> {
    const { sessionId } = invalidation.payload;

    // a draft discarded meanwhile hands back the propositions of its validated version: they are read after the lock
    const sessionOrdresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: { id: true } satisfies Prisma.OrdreDuJourSelect,
      where: { sessionId },
    });
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery(sessionOrdresDuJour.map(({ id }) => id)));

    const ordresDuJour = await this.db.tx.ordreDuJourVersion.findMany({
      distinct: ['ordreDuJourId'],
      orderBy: { version: 'desc' },
      select: {
        ordreDuJourId: true,
        propositions: { select: { propositionId: true } },
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { ordreDuJour: { sessionId } },
    });

    await this.updateRapporteurs({ ordresDuJour, sessionId });
  }

  /**
   * a validated ordre du jour keeps the name it was sent with: only the drafts naming the membre follow.
   * TODO: see InvalidateProcesVerbalUseCase.mapMembreRenamed, which finds the procès-verbaux naming the membre
   */
  private async followRenamedMembre(
    invalidation: Extract<DocInvalidation, { type: 'MembreRenamed' }>,
  ): Promise<void> {
    const membre = [{ id: invalidation.payload.userId }];

    // a draft opened meanwhile copies the old name from its validated version: every ordre du jour naming the
    // membre is locked, in one sorted batch, before its drafts are read
    const namingOrdresDuJour = await this.db.tx.ordreDuJourVersion.findMany({
      distinct: ['ordreDuJourId'],
      select: { ordreDuJourId: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: {
        OR: [
          { presidentDeSeanceId: invalidation.payload.userId },
          { propositions: { some: { rapporteurs: { array_contains: membre } } } },
        ],
      },
    });
    await this.db.tx.$queryRawTyped(
      lockOrdresDuJourRawQuery(namingOrdresDuJour.map(({ ordreDuJourId }) => ordreDuJourId)),
    );

    const propositions = await this.db.tx.ordreDuJourProposition.findMany({
      select: {
        propositionId: true,
        version: { select: { ordreDuJour: { select: { sessionId: true } }, ordreDuJourId: true } },
      } satisfies Prisma.OrdreDuJourPropositionSelect,
      where: {
        rapporteurs: { array_contains: membre },
        version: { status: 'DRAFT' },
      },
    });

    const propositionsPerSession = Map.groupBy(propositions, ({ version }) => version.ordreDuJour.sessionId);
    for (const [sessionId, sessionPropositions] of propositionsPerSession) {
      const propositionsPerOrdreDuJour = Map.groupBy(
        sessionPropositions,
        ({ version }) => version.ordreDuJourId,
      );

      await this.updateRapporteurs({
        ordresDuJour: [...propositionsPerOrdreDuJour].map(([ordreDuJourId, propositions]) => ({
          ordreDuJourId,
          propositions,
        })),
        sessionId,
      });
    }

    await this.followRenamedPresidentDeSeance(invalidation.payload);
  }

  /** a new titre de déport sends the same invalidation: only the drafts signed with another name are loaded */
  private async followRenamedPresidentDeSeance(membre: { userId: string }): Promise<void> {
    const presidentDeSeance = await this.db.tx.user.findUniqueOrThrow({
      select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
      where: { id: membre.userId },
    });

    const drafts = await this.db.tx.ordreDuJourVersion.findMany({
      select: { ordreDuJourId: true } satisfies Prisma.OrdreDuJourVersionSelect,
      where: {
        OR: [
          { presidentDeSeanceFirstName: { not: presidentDeSeance.firstName } },
          { presidentDeSeanceLastName: { not: presidentDeSeance.lastName } },
        ],
        presidentDeSeanceId: presidentDeSeance.id,
        status: 'DRAFT',
      },
    });

    for (const { ordreDuJourId } of drafts) {
      const ordreDuJour = await this.ordreDuJourRepository.find({ actorId: null, ordreDuJourId });
      ordreDuJour.followPresidentDeSeanceName(presidentDeSeance);
      await this.ordreDuJourRepository.persist(ordreDuJour);
    }
  }

  private async updateRapporteurs(command: {
    ordresDuJour: readonly {
      ordreDuJourId: string;
      propositions: readonly { propositionId: string | null }[];
    }[];
    sessionId: string;
  }): Promise<void> {
    const propositionIdsOf = (propositions: readonly { propositionId: string | null }[]) =>
      propositions.flatMap(({ propositionId }) => propositionId ?? []);

    const { items } = await this.docsPropositionsFinder.find({
      ids: [...new Set(command.ordresDuJour.flatMap(({ propositions }) => propositionIdsOf(propositions)))],
      sessionId: command.sessionId,
    });
    const propositionsPerId = new Map(items.map((proposition) => [proposition.id, proposition]));

    for (const { ordreDuJourId, propositions: ordreDuJourPropositions } of command.ordresDuJour) {
      const propositions = propositionIdsOf(ordreDuJourPropositions).flatMap((id) => {
        const proposition = propositionsPerId.get(id);
        return proposition ? [{ id, rapporteurs: namedMembresOf(proposition.rapporteurs) }] : [];
      });

      const ordreDuJour = await this.ordreDuJourRepository.find({ actorId: null, ordreDuJourId });
      ordreDuJour.updatePropositionsRapporteurs({ propositions });
      await this.ordreDuJourRepository.persist(ordreDuJour);
    }
  }
}
