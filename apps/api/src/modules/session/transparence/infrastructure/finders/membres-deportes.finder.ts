import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { Db } from '../../../../framework/database';
import { byProtocolOrder } from '../../../../shared/protocol-order';
import type { MembreDeporte } from '../dtos/proposition.dto';

/** the membres déportés of each proposition, in protocol order */
@Injectable()
export class MembresDeportesFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(query: { propositionIds: ReadonlySet<string> }): Promise<Map<string, MembreDeporte[]>> {
    if (query.propositionIds.size === 0) return new Map();
    assertPgParams(query.propositionIds);

    const deports = await this.db.tx.membreDeporte.findMany({
      select: {
        propositionId: true,
        user: { select: { firstName: true, id: true, lastName: true, sort: true } },
      } satisfies Prisma.MembreDeporteSelect,
      where: { propositionId: { in: [...query.propositionIds] } },
    });

    const membres = new Map<string, MembreDeporte[]>();
    for (const { propositionId, user } of deports.sort((a, b) => byProtocolOrder(a.user, b.user))) {
      const membre = { firstName: user.firstName, id: user.id, lastName: user.lastName };
      const propositionMembres = membres.get(propositionId);
      if (propositionMembres) propositionMembres.push(membre);
      else membres.set(propositionId, [membre]);
    }
    return membres;
  }

  /** the membre déporté ids of each proposition, for the rules that only compare them */
  async findIds(query: { propositionIds: ReadonlySet<string> }): Promise<Map<string, ReadonlySet<string>>> {
    const membres = await this.find(query);
    return new Map(
      membres.entries().map(([propositionId, list]) => [propositionId, new Set(list.map(({ id }) => id))]),
    );
  }
}
