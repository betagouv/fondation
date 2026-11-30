import { Injectable } from '@nestjs/common';

import { Db } from '../../framework/database';
import type { ActionTarget } from '../domain/action-target';
import type { LoggedAction } from '../domain/logged-action';

@Injectable()
export class ActionLogRepository {
  constructor(private readonly db: Db) {}

  async record(props: {
    at: Date;
    impersonatorId: string | null;
    lines: readonly { action: LoggedAction; target: ActionTarget }[];
    userId: string;
  }): Promise<void> {
    await this.db.tx.actionLog.createMany({
      data: props.lines.map(({ action, target }) => ({
        action,
        at: props.at,
        impersonatorId: props.impersonatorId,
        nominationFileId: target.type === 'NOMINATION_FILE' ? target.nominationFileId : null,
        sessionId: target.sessionId,
        targetId: target.type === 'NOMINATION_FILE' ? target.nominationFileId : target.sessionId,
        targetType: target.type,
        userId: props.userId,
      })),
    });
  }
}
