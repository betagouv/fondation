import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { toAuditionSchedule, toOptionalAuditionSchedule } from '../../../../../utils/audition-schedule';
import { Db } from '../../../../framework/database';
import { ObservationService } from '../../../../observation/observation.service';
import { PublishableAuditions } from '../../domain/audition-publication';

export type AuditionPublication = {
  auditions: PublishableAuditions;
  publishedAt: Date;
  publisher: { firstName: string; id: string; lastName: string } | null;
};

@Injectable()
export class AuditionPublicationFinder {
  constructor(
    private readonly db: Db,

    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
  ) {}

  // the propositions the secretariat never acted on follow their poste, which the membres see right away
  async current(query: { sessionId: string }): Promise<PublishableAuditions> {
    const propositions = await this.db.tx.proposition.findMany({
      select: {
        auditionDate: true,
        auditionRequested: true,
        auditionTime: true,
        id: true,
      } satisfies Prisma.PropositionSelect,
      where: {
        OR: [{ auditionDate: { not: null } }, { auditionRequested: { not: null } }],
        sessionId: query.sessionId,
      },
    });

    return PublishableAuditions.from({
      observants: await this.observations.internalFindObservantAuditions(query),
      propositions: new Map(
        propositions.map((proposition) => [
          proposition.id,
          {
            audition: toOptionalAuditionSchedule(proposition.auditionDate, proposition.auditionTime),
            requested: proposition.auditionRequested,
          },
        ]),
      ),
    });
  }

  async last(query: { sessionId: string }): Promise<AuditionPublication | null> {
    const publications = await this.lastBySession({ sessionIds: [query.sessionId] });
    return publications.get(query.sessionId) ?? null;
  }

  async lastBySession(query: { sessionIds: readonly string[] }): Promise<Map<string, AuditionPublication>> {
    // distinct runs in memory: picking the ids first keeps the older publications' rows out of the read
    const lasts = await this.db.tx.auditionPublication.findMany({
      distinct: ['sessionId'],
      orderBy: [{ sessionId: 'asc' }, { publishedAt: 'desc' }],
      select: { id: true } satisfies Prisma.AuditionPublicationSelect,
      where: { sessionId: { in: [...query.sessionIds] } },
    });
    const publications = await this.db.tx.auditionPublication.findMany({
      select: {
        observantAuditions: { select: { date: true, magistratId: true, time: true } },
        propositionAuditions: {
          select: { date: true, propositionId: true, requested: true, time: true },
        },
        publishedAt: true,
        publisher: { select: { firstName: true, id: true, lastName: true } },
        sessionId: true,
      } satisfies Prisma.AuditionPublicationSelect,
      where: { id: { in: lasts.map(({ id }) => id) } },
    });

    return new Map(
      publications.map((publication) => [
        publication.sessionId,
        {
          auditions: PublishableAuditions.from({
            observants: new Map(
              publication.observantAuditions.map(({ date, magistratId, time }) => [
                magistratId,
                toAuditionSchedule(date, time),
              ]),
            ),
            propositions: new Map(
              publication.propositionAuditions.map(({ date, propositionId, requested, time }) => [
                propositionId,
                { audition: toOptionalAuditionSchedule(date, time), requested },
              ]),
            ),
          }),
          publishedAt: publication.publishedAt,
          publisher: publication.publisher,
        },
      ]),
    );
  }
}
