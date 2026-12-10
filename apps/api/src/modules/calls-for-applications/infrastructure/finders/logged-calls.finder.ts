import { Injectable } from '@nestjs/common';

import { findLoggedCallsRawQuery } from '../../../../generated/prisma/sql';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import {
  callForApplicationsLogLabelOf,
  deletedCallForApplicationsLogLabelOf,
} from '../../domain/call-for-applications';

@Injectable()
export class LoggedCallsFinder {
  constructor(private readonly db: Db) {}

  async labels(query: {
    callIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    assertPgParams(query.callIds);

    const calls = await this.db.tx.$queryRawTyped(findLoggedCallsRawQuery([...query.callIds]));

    return new Map(
      calls.map(({ callId, createdAt, type }) => [
        callId,
        type
          ? { deleted: false, label: callForApplicationsLogLabelOf({ createdAt, type }) }
          : { deleted: true, label: deletedCallForApplicationsLogLabelOf({ createdAt }) },
      ]),
    );
  }
}
