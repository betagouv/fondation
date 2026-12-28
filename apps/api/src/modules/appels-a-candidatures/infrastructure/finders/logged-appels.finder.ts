import { Injectable } from '@nestjs/common';

import { findLoggedAppelsRawQuery } from '../../../../generated/prisma/sql';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import {
  appelACandidaturesLogLabelOf,
  deletedAppelACandidaturesLogLabelOf,
} from '../../domain/appel-a-candidatures';

@Injectable()
export class LoggedAppelsFinder {
  constructor(private readonly db: Db) {}

  async labels(query: {
    appelIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    assertPgParams(query.appelIds);

    const appels = await this.db.tx.$queryRawTyped(findLoggedAppelsRawQuery([...query.appelIds]));

    return new Map(
      appels.map(({ appelId, createdAt, type }) => [
        appelId,
        type
          ? { deleted: false, label: appelACandidaturesLogLabelOf({ createdAt, type }) }
          : { deleted: true, label: deletedAppelACandidaturesLogLabelOf({ createdAt }) },
      ]),
    );
  }
}
