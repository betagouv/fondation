import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { Db } from '../../framework/database';

@Injectable()
export class TransparenceAnomaliesRepository {
  constructor(private readonly db: Db) {}

  async findAlerted(lolfiSessionIds: readonly number[]): Promise<Map<number, string>> {
    const anomalies = await this.db.tx.lolfiTransparenceAnomaly.findMany({
      select: { lolfiSessionId: true, reason: true } satisfies Prisma.LolfiTransparenceAnomalySelect,
      where: { lolfiSessionId: { in: [...lolfiSessionIds] } },
    });

    return new Map(anomalies.map(({ lolfiSessionId, reason }) => [lolfiSessionId, reason]));
  }

  async recordAlert(anomaly: { lolfiSessionId: number; reason: string; alertedAt: Date }): Promise<void> {
    const { lolfiSessionId, ...alert } = anomaly;

    await this.db.tx.lolfiTransparenceAnomaly.upsert({
      create: anomaly,
      update: alert,
      where: { lolfiSessionId },
    });
  }

  async forget(lolfiSessionIds: readonly number[]): Promise<void> {
    await this.db.tx.lolfiTransparenceAnomaly.deleteMany({
      where: { lolfiSessionId: { in: [...lolfiSessionIds] } },
    });
  }
}
