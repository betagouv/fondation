import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import { roleEnumToPrismaRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { MembreFormation, membreRolesOf } from '../membre.utils';

export type ExcludingMembre = { id: string; firstName: string; lastName: string };

@Injectable()
export class ExcludedJuridictionsFinder {
  constructor(private readonly db: Db) {}

  async find(query: { membreIds: readonly string[] }): Promise<Map<string, Set<string>>> {
    assertPgParams(query.membreIds);

    const exclusions = await this.db.tx.excludedJuridiction.findMany({
      select: { juridictionId: true, userId: true } satisfies Prisma.ExcludedJuridictionSelect,
      where: { userId: { in: [...query.membreIds] } },
    });

    const byMembreId = new Map<string, Set<string>>();
    for (const { juridictionId, userId } of exclusions) {
      byMembreId.set(userId, (byMembreId.get(userId) ?? new Set()).add(juridictionId));
    }

    return byMembreId;
  }

  /** deactivated membres included: a rapporteur deactivated since keeps the propositions they have */
  async findExcludingMembres(query: {
    formations: readonly MembreFormation[];
    juridictionIds: readonly string[];
  }): Promise<Map<string, ExcludingMembre[]>> {
    if (query.juridictionIds.length === 0) return new Map();
    assertPgParams(query.juridictionIds);

    const exclusions = await this.db.tx.excludedJuridiction.findMany({
      orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
      select: {
        juridictionId: true,
        user: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.ExcludedJuridictionSelect,
      where: {
        juridictionId: { in: [...query.juridictionIds] },
        user: { role: { in: membreRolesOf(query.formations).map(roleEnumToPrismaRoleEnum) } },
      },
    });

    const byJuridictionId = new Map<string, ExcludingMembre[]>();
    for (const { juridictionId, user } of exclusions) {
      byJuridictionId.set(juridictionId, [...(byJuridictionId.get(juridictionId) ?? []), user]);
    }

    return byJuridictionId;
  }
}
