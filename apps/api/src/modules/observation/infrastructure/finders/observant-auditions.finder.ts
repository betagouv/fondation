import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { type AuditionSchedule, toAuditionSchedule } from '../../../../utils/audition-schedule';
import { Db } from '../../../framework/database';

export type ObservantAuditionWithObservations = {
  audition: AuditionSchedule;
  magistratId: string;
  observations: { observationId: string; propositionId: string }[];
};

@Injectable()
export class ObservantAuditionsFinder {
  constructor(private readonly db: Db) {}

  async findByMagistratId(predicate: {
    magistratIds?: readonly string[];
    sessionId: string;
  }): Promise<Map<string, AuditionSchedule>> {
    const auditions = await this.db.tx.observantAudition.findMany({
      select: { date: true, magistratId: true, time: true } satisfies Prisma.ObservantAuditionSelect,
      where: {
        magistratId: predicate.magistratIds ? { in: [...predicate.magistratIds] } : undefined,
        sessionId: predicate.sessionId,
      },
    });

    return new Map(
      auditions.map((audition) => [audition.magistratId, toAuditionSchedule(audition.date, audition.time)]),
    );
  }

  async findWithObservations(query: { sessionId: string }): Promise<ObservantAuditionWithObservations[]> {
    const auditions = await this.db.tx.observantAudition.findMany({
      select: {
        date: true,
        magistrat: {
          select: {
            observations: {
              select: { id: true, propositionId: true },
              where: { sessionId: query.sessionId },
            },
          },
        },
        magistratId: true,
        time: true,
      } satisfies Prisma.ObservantAuditionSelect,
      where: { sessionId: query.sessionId },
    });

    return auditions.map((audition) => ({
      audition: toAuditionSchedule(audition.date, audition.time),
      magistratId: audition.magistratId,
      observations: audition.magistrat.observations.map(({ id, propositionId }) => ({
        observationId: id,
        propositionId,
      })),
    }));
  }

  async findObservations(query: {
    magistratIds: readonly string[];
    sessionId: string;
  }): Promise<Map<string, { observationId: string; propositionId: string }[]>> {
    const observations = await this.db.tx.observation.findMany({
      select: { id: true, magistratId: true, propositionId: true } satisfies Prisma.ObservationSelect,
      where: { magistratId: { in: [...query.magistratIds] }, sessionId: query.sessionId },
    });

    const byMagistrat = new Map<string, { observationId: string; propositionId: string }[]>();
    for (const { id, magistratId, propositionId } of observations) {
      byMagistrat.set(magistratId, [
        ...(byMagistrat.get(magistratId) ?? []),
        { observationId: id, propositionId },
      ]);
    }
    return byMagistrat;
  }
}
