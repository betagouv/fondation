import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { fullname } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import {
  ACTION_LOG_PERIODS,
  ACTION_LOG_RETENTION,
  actionLogPeriodLabel,
  DEFAULT_ACTION_LOG_PERIOD,
} from '../../domain/action-log-period';
import { foundTargetLabel } from '../../domain/action-target';
import { ACTION_KINDS, actionKindLabel, LOGGED_ACTIONS, loggedActionLabel } from '../../domain/logged-action';
import type { ListedActionLogFiltersDto } from '../action-log.dto';

@Injectable()
export class ListActionLogFiltersQuery {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly transparence: TransparenceService,
  ) {}

  @Transactional()
  async handle(): Promise<ListedActionLogFiltersDto> {
    const persons = await this.db.tx.user.findMany({
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
      where: { OR: [{ actionLogs: { some: {} } }, { actionLogsAsImpersonator: { some: {} } }] },
    });
    const sessionIds = await this.db.tx.actionLog.groupBy({
      by: ['sessionId'],
      where: { sessionId: { not: null } },
    });
    const sessions = await this.transparence.internalFindSessionLabels({
      sessionIds: sessionIds.flatMap(({ sessionId }) => (sessionId ? [sessionId] : [])),
    });
    const oldest = await this.db.tx.actionLog.aggregate({ _min: { at: true } });

    return {
      actions: LOGGED_ACTIONS.map((id) => ({ id, label: loggedActionLabel(id) })),
      defaultPeriod: DEFAULT_ACTION_LOG_PERIOD,
      kinds: ACTION_KINDS.map((id) => ({ id, label: actionKindLabel(id) })),
      oldestAt: oldest._min.at?.toISOString() ?? null,
      periods: ACTION_LOG_PERIODS.map((id) => ({ id, label: actionLogPeriodLabel(id) })),
      persons: persons.map((person) => ({ id: person.id, label: fullname(person) })),
      retention: { id: ACTION_LOG_RETENTION, label: actionLogPeriodLabel(ACTION_LOG_RETENTION) },
      sessions: [...sessions].map(([id, found]) => ({ id, label: foundTargetLabel('SESSION', found) })),
    };
  }
}
