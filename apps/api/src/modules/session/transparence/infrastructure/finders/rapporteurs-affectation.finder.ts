import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';

import { AffectationVersionFinder } from './affectation-version.finder';
import { PropositionsRestitueesFinder } from './propositions-restituees.finder';

@Injectable()
export class RapporteursAffectationFinder {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,

    private readonly propositionsRestituees: PropositionsRestitueesFinder,
  ) {}

  // the secretariat works on the last version of the affectations, published or not
  @Transactional()
  async find(query: {
    propositionId: string;
    sessionId: string;
  }): Promise<{ isLocked: boolean; rapporteursCount: number }> {
    const version = await this.versions.last({ sessionId: query.sessionId });
    const rapporteursCount = version.isNone()
      ? 0
      : await this.db.tx.propositionToRapporteur.count({
          where: { propositionId: query.propositionId, versionId: version.id },
        } satisfies Prisma.PropositionToRapporteurCountArgs);
    const propositionRestitueeIds = await this.propositionsRestituees.find({
      propositionIds: new Set([query.propositionId]),
    });

    return { isLocked: propositionRestitueeIds.has(query.propositionId), rapporteursCount };
  }

  @Transactional()
  async findAssigned(query: {
    propositionIds: readonly string[];
    sessionId: string;
  }): Promise<Map<string, Set<string>>> {
    const version = await this.versions.last({ sessionId: query.sessionId });
    if (version.isNone()) return new Map();

    const rapporteurs = await this.db.tx.propositionToRapporteur.findMany({
      select: { propositionId: true, userId: true } satisfies Prisma.PropositionToRapporteurSelect,
      where: { propositionId: { in: query.propositionIds as string[] }, versionId: version.id },
    });

    const assigned = new Map<string, Set<string>>();
    for (const { propositionId, userId } of rapporteurs) {
      assigned.set(propositionId, (assigned.get(propositionId) ?? new Set()).add(userId));
    }
    return assigned;
  }
}
