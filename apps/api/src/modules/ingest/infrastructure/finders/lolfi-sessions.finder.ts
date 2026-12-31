import { Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { countLolfiSessionDesignations } from '../../../../generated/prisma/sql';
import { DateOnly } from '../../../../utils/date-only';
import { API_CONFIG_TOKEN, ApiConfig } from '../../../framework/config';
import { Db } from '../../../framework/database';
import { ReceivedDesignations } from '../../domain/incomplete-transparence';

const FIRST_SYNCHRONISED_PUBLICATION = new Date(Date.UTC(2026, 5, 1));

export type LolfiSessionToSynchronise = {
  id: number;
  name: string | null;
  creationDate: DateOnly;
};

@Injectable()
export class LolfiSessionsFinder {
  private readonly publishedFrom: Date | undefined;

  constructor(
    private readonly db: Db,
    @Inject(API_CONFIG_TOKEN) config: ApiConfig,
  ) {
    this.publishedFrom = config.isProduction ? FIRST_SYNCHRONISED_PUBLICATION : undefined;
  }

  async find(): Promise<LolfiSessionToSynchronise[]> {
    const sessions = await this.db.tx.lolfiSession.findMany({
      select: { createdAt: true, id: true, label: true } satisfies Prisma.LolfiSessionSelect,
      where: this.publishedFrom ? { createdAt: { gte: this.publishedFrom } } : undefined,
    });

    return sessions.map(({ id, label, createdAt }) => ({
      creationDate: DateOnly.fromUtcDate(createdAt),
      id,
      name: label,
    }));
  }

  async findDesignations(sessionIds: readonly number[]): Promise<Map<number, ReceivedDesignations>> {
    const sessions = await this.db.tx.$queryRawTyped(countLolfiSessionDesignations([...sessionIds]));

    return new Map(
      sessions.map(({ sessionId, candidatures, siege, parquet }) => [
        sessionId,
        {
          candidatures: candidatures ?? 0,
          perFormation: { PARQUET: parquet ?? 0, SIEGE: siege ?? 0 },
        },
      ]),
    );
  }
}
