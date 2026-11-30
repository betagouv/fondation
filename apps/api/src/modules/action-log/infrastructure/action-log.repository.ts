import { Injectable } from '@nestjs/common';

import { Db } from '../../framework/database';
import { type ActionLine, groupKeyOf } from '../domain/action-line';
import { targetIdOf } from '../domain/action-target';

@Injectable()
export class ActionLogRepository {
  constructor(private readonly db: Db) {}

  async record(lines: readonly ActionLine[]): Promise<void> {
    const rows = lines.map((line) => ({
      action: line.action,
      at: line.at,
      groupKey: groupKeyOf(line),
      impersonatorId: line.impersonatorId,
      nominationFileId: 'nominationFileId' in line.target ? line.target.nominationFileId : null,
      sessionId: 'sessionId' in line.target ? line.target.sessionId : null,
      targetId: targetIdOf(line.target),
      targetType: line.target.type,
      userId: line.userId,
    }));

    const once = rows.filter(({ groupKey }) => groupKey === null);
    if (once.length > 0) await this.db.tx.actionLog.createMany({ data: once });

    // a request saves one continuous edit at most
    for (const row of rows) {
      if (row.groupKey === null) continue;
      await this.db.tx.actionLog.upsert({
        create: row,
        update: { at: row.at },
        where: { groupKey: row.groupKey },
      });
    }
  }
}
