import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { RoleEnum } from '../../../shared/role.enum';
import { ObservationFollowUp } from '../../domain/observation-follow-up';
import { PriorFollowUpsFinder } from '../finders/prior-follow-ups.finder';

export class FoundPriorFollowUpsDto extends createZodDto(
  z.object({
    followUps: z
      .array(
        z.object({
          comments: z
            .array(z.string())
            .describe(
              'the distinct comments given with this follow-up, in the order the observations were received',
            ),
          value: z.enum(ObservationFollowUp.enum),
        }),
      )
      .describe(
        'the follow-ups given to the latest observations of the proposed magistrat, in display order; empty once they were proposed in between without a sursis à statuer',
      ),
  }),
) {}

@Injectable()
export class FindPriorFollowUpsQuery {
  constructor(
    private readonly db: Db,
    private readonly priorFollowUps: PriorFollowUpsFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  handle(query: {
    nominationFileId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<FoundPriorFollowUpsDto> {
    return this.db.withTransaction(async () => {
      await this.sessions.internalGetVisibleSession(query);
      const files = await this.sessions.internalFindNominationFilesByIds({
        nominationFileIds: [query.nominationFileId],
      });
      if (files.get(query.nominationFileId)?.sessionId !== query.sessionId) throw new NotFoundException();

      const followUps = await this.priorFollowUps.find({ nominationFileIds: [query.nominationFileId] });
      return { followUps: followUps.get(query.nominationFileId) ?? [] };
    });
  }
}
