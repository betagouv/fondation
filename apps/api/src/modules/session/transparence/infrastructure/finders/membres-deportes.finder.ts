import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';
import { byProtocolOrder } from '../../../../shared/protocol-order';
import type { MembreDeporte } from '../dtos/nomination-file.dto';

/** the membres déportés of each file, in protocol order */
@Injectable()
export class MembresDeportesFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(query: { nominationFileIds: ReadonlySet<string> }): Promise<Map<string, MembreDeporte[]>> {
    if (query.nominationFileIds.size === 0) return new Map();
    assertPgParams(query.nominationFileIds);

    const deports = await this.db.tx.membreDeporte.findMany({
      select: {
        nominationFileId: true,
        user: { select: { firstName: true, id: true, lastName: true, sort: true } },
      } satisfies Prisma.MembreDeporteSelect,
      where: { nominationFileId: { in: [...query.nominationFileIds] } },
    });

    const members = new Map<string, MembreDeporte[]>();
    for (const { nominationFileId, user } of deports.sort((a, b) => byProtocolOrder(a.user, b.user))) {
      const member = { firstName: user.firstName, id: user.id, lastName: user.lastName };
      const fileMembers = members.get(nominationFileId);
      if (fileMembers) fileMembers.push(member);
      else members.set(nominationFileId, [member]);
    }
    return members;
  }

  /** the membre déporté ids of each file, for the rules that only compare them */
  async findIds(query: {
    nominationFileIds: ReadonlySet<string>;
  }): Promise<Map<string, ReadonlySet<string>>> {
    const members = await this.find(query);
    return new Map(
      members
        .entries()
        .map(([nominationFileId, list]) => [nominationFileId, new Set(list.map(({ id }) => id))]),
    );
  }
}
