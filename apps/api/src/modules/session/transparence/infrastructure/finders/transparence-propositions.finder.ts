import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { isAuditionExpected, isAuditionRequired } from '../../../../shared/policies/auditioned-poste.policy';
import { PropositionSnapshot } from '../../domain/proposition-snapshot';

import { PropositionsRestitueesFinder } from './propositions-restituees.finder';

@Injectable()
export class TransparencePropositionsFinder {
  constructor(
    private readonly db: Db,

    private readonly propositionsRestituees: PropositionsRestitueesFinder,
  ) {}

  @Transactional()
  async bySessionAndPropositionNumber(query: {
    propositionNumbers: readonly number[];
    sessionId: string;
  }): Promise<{ id: string; propositionNumber: number }[]> {
    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true, number: true } satisfies Prisma.PropositionSelect,
      where: {
        number: { in: query.propositionNumbers as number[] },
        sessionId: query.sessionId,
      },
    });

    return propositions
      .filter((x): x is { id: string; number: number } => isDefined(x.number))
      .map(({ id, number: propositionNumber }) => ({ id, propositionNumber }));
  }

  @Transactional()
  async idsInSession(query: { ids: readonly string[]; sessionId: string }): Promise<Set<string>> {
    assertPgParams(query.ids);

    const propositions = await this.db.tx.proposition.findMany({
      select: { id: true } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.ids] }, sessionId: query.sessionId },
    });

    return new Set(propositions.map(({ id }) => id));
  }

  @Transactional()
  async findSnapshots(query: {
    propositionIds: Set<string> | undefined;
    sessionId: string;
  }): Promise<PropositionSnapshot[]> {
    assertPgParams(query.propositionIds || []);

    const inIds =
      (query.propositionIds?.size ?? 0) > 0 ? { in: [...(query.propositionIds ?? [])] } : undefined;
    const snapshots = await this.db.tx.proposition.findMany({
      select: {
        auditionRequested: true,
        detectedJuridiction: { select: { typeJur: true } },
        detectedJuridictionId: true,
        detectedTargetedFonctionId: true,
        id: true,
        outcome: true,
        targetedPoste: true,
      } satisfies Prisma.PropositionSelect,
      where: { id: inIds, sessionId: query.sessionId },
    });

    const propositionRestitueeIds = await this.propositionsRestituees.find({
      propositionIds: new Set(snapshots.map(({ id }) => id)),
    });

    return snapshots.map((proposition) => {
      const poste = {
        ...proposition,
        detectedJuridictionType: proposition.detectedJuridiction?.typeJur ?? null,
      };
      return {
        auditionRequired: isAuditionRequired(poste),
        id: proposition.id,
        isRestitue: propositionRestitueeIds.has(proposition.id),
        outcome: proposition.outcome,
        posteRequiresAudition: isAuditionExpected(poste),
      };
    });
  }
}
