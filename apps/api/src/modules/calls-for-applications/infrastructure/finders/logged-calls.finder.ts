import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import {
  callForApplicationsLogLabelOf,
  deletedCallForApplicationsLogLabelOf,
} from '../../domain/call-for-applications';

@Injectable()
export class LoggedCallsFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async labels(query: {
    callIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    assertPgParams(query.callIds);

    const calls = await this.db.tx.callForApplications.findMany({
      select: { id: true, type: true } satisfies Prisma.CallForApplicationsSelect,
      where: { id: { in: [...query.callIds] } },
    });
    const creations = await this.db.tx.callForApplicationsChange.findMany({
      select: { at: true, callId: true } satisfies Prisma.CallForApplicationsChangeSelect,
      where: { action: 'CREATED', callId: { in: [...query.callIds] } },
    });
    const typeOf = new Map(calls.map(({ id, type }) => [id, type]));

    return new Map(
      creations.map(({ at: createdAt, callId }) => {
        const type = typeOf.get(callId);
        return [
          callId,
          type
            ? { deleted: false, label: callForApplicationsLogLabelOf({ createdAt, type }) }
            : { deleted: true, label: deletedCallForApplicationsLogLabelOf({ createdAt }) },
        ] as const;
      }),
    );
  }
}
