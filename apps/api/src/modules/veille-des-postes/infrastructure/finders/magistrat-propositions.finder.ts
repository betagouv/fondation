import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { currentPosteIdOf } from '../../../shared/current-poste';
import { type MagistratProposition, propositionStageOf } from '../../domain/poste-alert';

@Injectable()
export class MagistratPropositionsFinder {
  constructor(
    private readonly db: Db,
    private readonly sessions: TransparenceService,
  ) {}

  /** the earliest proposition each magistrat is still awaiting */
  async byMagistrats(query: { magistratIds: readonly string[] }): Promise<Map<string, MagistratProposition>> {
    if (query.magistratIds.length === 0) return new Map();

    const propositions = await this.sessions.internalFindMagistratsPropositions(query);
    const proposed = [...propositions.values()].flat();
    const propositionIds = new Set(proposed.map(({ id }) => id));
    const sessionStatuses = await this.sessions.internalFindSessionStatuses({
      sessionIds: [...new Set(proposed.map(({ session }) => session.id))],
    });
    const restitueIds = await this.sessions.internalFindPropositionsRestituees({
      propositionIds,
    });
    const issues = await this.sessions.internalFindIssuesPropositions({ propositionIds });
    const magistratIds = [...propositions.keys()];
    assertPgParams(magistratIds);
    const magistrats = await this.db.tx.magistrat.findMany({
      select: { currentPosteId: true, id: true } satisfies Prisma.MagistratSelect,
      where: { id: { in: magistratIds } },
    });
    const currentPosteIds = new Map(
      magistrats.map(({ currentPosteId, id }) => [id, currentPosteIdOf(currentPosteId)]),
    );

    const earliest = new Map<string, MagistratProposition>();
    for (const [magistratId, ofMagistrat] of propositions) {
      for (const proposition of ofMagistrat) {
        const stage = propositionStageOf({
          isArchived: sessionStatuses.get(proposition.session.id) === 'ARCHIVED',
          isOnTargetedPoste: currentPosteIds.get(magistratId) === proposition.targetedPosteId,
          isRestitue: restitueIds.has(proposition.id),
          issue: issues.get(proposition.id) ?? null,
        });
        if (!stage) continue;

        earliest.set(magistratId, {
          sessionDate: proposition.session.date,
          sessionName: proposition.session.name,
          stage,
          targetedPoste: proposition.targetedPoste,
        });
        break;
      }
    }
    return earliest;
  }
}
