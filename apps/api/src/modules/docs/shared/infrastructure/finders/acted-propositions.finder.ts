import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { IssueProposition } from '../../../../shared/issue-proposition.enum';
import { FINAL_DOC_ISSUES_PROPOSITION } from '../../domain/doc-issue-proposition';

/** the business closes a proposition with its notice restituée, not with the procès-verbal, see PropositionsInProcesVerbalFinder */
@Injectable()
export class ActedPropositionsFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async find(query: { propositionIds: Set<string> }): Promise<Set<string>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.noticeDeRestitutionProposition.findMany({
      where: {
        issue: { in: [...FINAL_DOC_ISSUES_PROPOSITION] },
        noticeDeRestitution: { hasRestitution: true },
        propositionId: { in: [...query.propositionIds] },
      },
      select: { propositionId: true } satisfies Prisma.NoticeDeRestitutionPropositionSelect,
      distinct: ['propositionId'],
    });

    const restitueIds = new Set(
      propositions.flatMap(({ propositionId }) => (isDefined(propositionId) ? [propositionId] : [])),
    );
    if (restitueIds.size === 0) return restitueIds;

    // a proposition restituée once may since have been given a non final issue again
    const issues = await this.sessions.internalFindIssuesPropositions({
      propositionIds: restitueIds,
    });
    return new Set([...restitueIds].filter((id) => IssueProposition.isFinal(issues.get(id) ?? null)));
  }
}
