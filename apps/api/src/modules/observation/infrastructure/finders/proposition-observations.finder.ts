import { Injectable } from '@nestjs/common';
import { load } from 'cheerio';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import type { ObservationFollowUpEnum } from '../../domain/observation-follow-up';

type Observant = { id: string; name: string };

export type PropositionObservation = {
  dateReception: Date;
  description: string;
  followUp: ObservationFollowUpEnum | null;
  /** whether the membre asking wrote a comment on it */
  hasUserComment: boolean;
  id: string;
  magistrat: Observant;
};

@Injectable()
export class PropositionObservationsFinder {
  constructor(private readonly db: Db) {}

  async find(query: {
    propositionIds: ReadonlySet<string>;
    userId: string;
  }): Promise<Map<string, PropositionObservation[]>> {
    assertPgParams(query.propositionIds);

    const observations = await this.db.tx.observation.findMany({
      orderBy: [{ dateReception: 'asc' }, { id: 'asc' }],
      select: {
        dateReception: true,
        description: true,
        followUp: true,
        id: true,
        magistrat: { select: { firstName: true, id: true, lastName: true, marriedName: true } },
        membreComments: { select: { comment: true }, where: { userId: query.userId } },
        propositionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { propositionId: { in: [...query.propositionIds] } },
    });

    const byPropositionId = new Map<string, PropositionObservation[]>();
    for (const { magistrat, membreComments, propositionId, ...observation } of observations) {
      const list = byPropositionId.get(propositionId) ?? [];
      list.push({
        ...observation,
        // a comment emptied in the editor still holds its html tags
        hasUserComment: membreComments.some(({ comment }) => !!load(comment).text().trim()),
        magistrat: { id: magistrat.id, name: magistratFullName(magistrat) },
      });
      byPropositionId.set(propositionId, list);
    }

    return byPropositionId;
  }

  received(query: {
    magistratId: string;
  }): Promise<{ dateReception: Date; id: string; propositionId: string }[]> {
    return this.db.tx.observation.findMany({
      select: { dateReception: true, id: true, propositionId: true } satisfies Prisma.ObservationSelect,
      where: { magistratId: query.magistratId },
    });
  }

  async observants(query: { propositionIds: ReadonlySet<string> }): Promise<Map<string, Observant[]>> {
    assertPgParams(query.propositionIds);

    const observations = await this.db.tx.observation.findMany({
      orderBy: [{ dateReception: 'asc' }, { id: 'asc' }],
      select: {
        magistrat: { select: { firstName: true, id: true, lastName: true, marriedName: true } },
        propositionId: true,
      } satisfies Prisma.ObservationSelect,
      where: { propositionId: { in: [...query.propositionIds] } },
    });

    const byPropositionId = new Map<string, Observant[]>();
    for (const { magistrat, propositionId } of observations) {
      const list = byPropositionId.get(propositionId) ?? [];
      list.push({ id: magistrat.id, name: magistratFullName(magistrat) });
      byPropositionId.set(propositionId, list);
    }

    return byPropositionId;
  }

  /** The name of the magistrat who sent each observation found */
  async observantNames(query: { observationIds: readonly string[] }): Promise<Map<string, string>> {
    assertPgParams(query.observationIds);

    const observations = await this.db.tx.observation.findMany({
      select: {
        id: true,
        magistrat: { select: { firstName: true, lastName: true, marriedName: true } },
      } satisfies Prisma.ObservationSelect,
      where: { id: { in: [...query.observationIds] } },
    });

    return new Map(observations.map(({ id, magistrat }) => [id, magistratFullName(magistrat)]));
  }
}
