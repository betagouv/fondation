import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { NominationFileOutcome } from '../../../../shared/nomination-file-outcome.enum';
import { FINAL_DOC_PROPOSITION_OUTCOMES } from '../../domain/doc-proposition-outcome';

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
        noticeDeRestitution: { hasRestitution: true },
        outcome: { in: [...FINAL_DOC_PROPOSITION_OUTCOMES] },
        propositionId: { in: [...query.propositionIds] },
      },
      select: { propositionId: true } satisfies Prisma.NoticeDeRestitutionPropositionSelect,
      distinct: ['propositionId'],
    });

    const restitueIds = new Set(
      propositions.flatMap(({ propositionId }) => (isDefined(propositionId) ? [propositionId] : [])),
    );
    if (restitueIds.size === 0) return restitueIds;

    // a proposition restituée once may since have been given a non final outcome again
    const outcomes = await this.sessions.internalFindNominationFileOutcomes({
      nominationFileIds: restitueIds,
    });
    return new Set([...restitueIds].filter((id) => NominationFileOutcome.isFinal(outcomes.get(id) ?? null)));
  }
}
