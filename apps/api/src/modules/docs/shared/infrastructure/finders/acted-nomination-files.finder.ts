import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { NominationFileOutcome } from '../../../../shared/nomination-file-outcome.enum';
import { FINAL_DOC_NOMINATION_FILE_OUTCOMES } from '../../domain/doc-nomination-file-outcome';

/** the business closes a proposition with its notice restituée, not with the procès-verbal, see ReportedNominationFilesFinder */
@Injectable()
export class ActedNominationFilesFinder {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async find(query: { fileIds: Set<string> }): Promise<Set<string>> {
    assertPgParams(query.fileIds);

    const files = await this.db.tx.noticeDeRestitutionNominationFile.findMany({
      where: {
        nominationFileId: { in: [...query.fileIds] },
        noticeDeRestitution: { hasRestitution: true },
        outcome: { in: [...FINAL_DOC_NOMINATION_FILE_OUTCOMES] },
      },
      select: { nominationFileId: true } satisfies Prisma.NoticeDeRestitutionNominationFileSelect,
      distinct: ['nominationFileId'],
    });

    const restitueeIds = new Set(
      files.flatMap(({ nominationFileId }) => (isDefined(nominationFileId) ? [nominationFileId] : [])),
    );
    if (restitueeIds.size === 0) return restitueeIds;

    // a file restitué once may since have been given a non final outcome again
    const outcomes = await this.sessions.internalFindNominationFileOutcomes({
      nominationFileIds: restitueeIds,
    });
    return new Set([...restitueeIds].filter((id) => NominationFileOutcome.isFinal(outcomes.get(id) ?? null)));
  }
}
