import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertIsDefined } from '../../../../utils/is-defined';
import { fullname } from '../../../../utils/user.util';
import { AppelsACandidaturesService } from '../../../appels-a-candidatures/appels-a-candidatures.service';
import { DocsService } from '../../../docs/docs.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { paginate, type Pagination } from '../../../framework/pagination';
import { ObservationService } from '../../../observation/observation.service';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { type ActionLogPeriod, DEFAULT_ACTION_LOG_PERIOD, periodStart } from '../../domain/action-log-period';
import { type ActionTarget, describeTarget, targetIdOf } from '../../domain/action-target';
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
    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
    private readonly appels: AppelsACandidaturesService,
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
        propositionId: true,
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
    const idsOf = (types: readonly ActionTarget['type'][]) =>
      targets.flatMap((target) => (types.includes(target.type) ? [targetIdOf(target)] : []));
    const sessions = await this.transparence.internalFindSessionLabels({
      sessionIds: targets.flatMap((target) =>
        target.type === 'SESSION' || target.type === 'ORDRE_DU_JOUR' || target.type === 'PROCES_VERBAL'
          ? [target.sessionId]
          : [],
      ),
    });
    const propositions = await this.transparence.internalFindPropositionLabels({
      propositionIds: targets.flatMap((target) => ('propositionId' in target ? [target.propositionId] : [])),
    });
    const documents = await this.docs.internalFindDocumentLabels({
      noticeDeRestitutionIds: idsOf(['NOTICE_DE_RESTITUTION']),
      ordreDuJourIds: idsOf(['ORDRE_DU_JOUR']),
      procesVerbalIds: idsOf(['PROCES_VERBAL']),
    });
    const observants = await this.observations.internalFindObservantNames({
      observationIds: idsOf(['OBSERVATION']),
    });
    const accounts = await this.db.tx.user.findMany({
      select: { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect,
      where: { id: { in: idsOf(['USER']) } },
    });
    const accountNames = new Map(accounts.map((account) => [account.id, fullname(account)]));
    const appels = await this.appels.internalFindAppelLabels({ appelIds: idsOf(['APPEL_A_CANDIDATURES']) });

    return paginate({
      items: lines.map((line, index) => {
        const target = targets[index]!;
        const found = {
          account: accountNames.get(line.targetId),
          appel: appels.get(line.targetId),
          document: documents.get(line.targetId),
          observant: observants.get(line.targetId),
          owner:
            'propositionId' in target
              ? propositions.get(target.propositionId)
              : 'sessionId' in target
                ? sessions.get(target.sessionId)
                : undefined,
        };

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
  propositionId: string | null;
  sessionId: string | null;
  targetId: string;
  targetType: ActionTarget['type'];
}): ActionTarget {
  const sessionId = () => assertIsDefined(line.sessionId, `the action on ${line.targetId} has no session`);
  const propositionId = () =>
    assertIsDefined(line.propositionId, `the action on ${line.targetId} has no proposition`);

  switch (line.targetType) {
    case 'ORDRE_DU_JOUR':
    case 'PROCES_VERBAL':
      return { documentId: line.targetId, sessionId: sessionId(), type: line.targetType };
    case 'APPEL_A_CANDIDATURES':
      return { appelId: line.targetId, type: 'APPEL_A_CANDIDATURES' };
    case 'PROPOSITION':
      return { propositionId: line.targetId, sessionId: sessionId(), type: 'PROPOSITION' };
    case 'NOTICE_DE_RESTITUTION':
      return { documentId: line.targetId, type: 'NOTICE_DE_RESTITUTION' };
    case 'OBSERVATION':
      return {
        observationId: line.targetId,
        propositionId: propositionId(),
        sessionId: sessionId(),
        type: 'OBSERVATION',
      };
    case 'RAPPORT':
      return {
        propositionId: propositionId(),
        rapportId: line.targetId,
        sessionId: sessionId(),
        type: 'RAPPORT',
      };
    case 'SESSION':
      return { sessionId: line.targetId, type: 'SESSION' };
    case 'USER':
      return { type: 'USER', userId: line.targetId };
  }
}
