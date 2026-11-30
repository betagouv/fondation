import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertIsDefined } from '../../../../utils/is-defined';
import { fullname } from '../../../../utils/user.util';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { paginate, type Pagination } from '../../../framework/pagination';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { type ActionLogPeriod, DEFAULT_ACTION_LOG_PERIOD, periodStart } from '../../domain/action-log-period';
import { type ActionTarget, describeTarget } from '../../domain/action-target';
import {
  type ActionKind,
  filteredActions,
  type LoggedAction,
  loggedActionLabel,
} from '../../domain/logged-action';
import type { ListedActionLogsDto } from '../action-log.dto';

const PERSON_SELECT = { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect;

export type ActionLogsListing = {
  actions: readonly LoggedAction[];
  kinds: readonly ActionKind[];
  pagination: Pagination;
  period: ActionLogPeriod | undefined;
  personIds: readonly string[];
  sessionIds: readonly string[];
};

@Injectable()
export class ListActionLogsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly transparence: TransparenceService,
  ) {}

  @Transactional()
  async handle(query: ActionLogsListing): Promise<ListedActionLogsDto> {
    const actions = filteredActions(query);
    const where = {
      action: actions ? { in: actions } : undefined,
      at: { gte: periodStart(query.period ?? DEFAULT_ACTION_LOG_PERIOD, this.clock.now()) },
      OR:
        query.personIds.length > 0
          ? [{ userId: { in: [...query.personIds] } }, { impersonatorId: { in: [...query.personIds] } }]
          : undefined,
      sessionId: query.sessionIds.length > 0 ? { in: [...query.sessionIds] } : undefined,
    } satisfies Prisma.ActionLogWhereInput;

    const totalCount = await this.db.tx.actionLog.count({ where });
    const lines = await this.db.tx.actionLog.findMany({
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      select: {
        action: true,
        at: true,
        id: true,
        impersonator: { select: PERSON_SELECT },
        nominationFileId: true,
        sessionId: true,
        targetId: true,
        targetType: true,
        user: { select: PERSON_SELECT },
      } satisfies Prisma.ActionLogSelect,
      skip: (query.pagination.page - 1) * query.pagination.limit,
      take: query.pagination.limit,
      where,
    });

    const targets = lines.map(targetOf);
    const sessions = await this.transparence.internalFindSessionLabels({
      sessionIds: targets.flatMap((target) => (target.type === 'SESSION' ? [target.sessionId] : [])),
    });
    const nominationFiles = await this.transparence.internalFindNominationFileLabels({
      nominationFileIds: targets.flatMap((target) =>
        target.type === 'NOMINATION_FILE' ? [target.nominationFileId] : [],
      ),
    });

    return paginate({
      items: lines.map((line, index) => {
        const target = targets[index]!;
        const found =
          target.type === 'SESSION'
            ? sessions.get(target.sessionId)
            : nominationFiles.get(target.nominationFileId);

        return {
          id: line.id,
          at: line.at.toISOString(),
          person: personOf(line.user),
          impersonator: line.impersonator && personOf(line.impersonator),
          action: { id: line.action, label: loggedActionLabel(line.action) },
          target: describeTarget(target, found),
        };
      }),
      pagination: query.pagination,
      totalCount,
    });
  }
}

function personOf(user: { firstName: string; id: string; lastName: string }) {
  return { id: user.id, label: fullname(user) };
}

function targetOf(line: {
  nominationFileId: string | null;
  sessionId: string | null;
  targetId: string;
  targetType: ActionTarget['type'];
}): ActionTarget {
  switch (line.targetType) {
    case 'NOMINATION_FILE':
      return {
        nominationFileId: line.targetId,
        sessionId: assertIsDefined(line.sessionId, `the action on ${line.targetId} has no session`),
        type: 'NOMINATION_FILE',
      };
    case 'SESSION':
      return { sessionId: line.targetId, type: 'SESSION' };
  }
}
