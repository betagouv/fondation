import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { Db } from '../../../framework/database';
import { roleEnumToPrismaRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { MemberFormation, memberRolesOf } from '../member.utils';

export type ExcludingMember = { id: string; firstName: string; lastName: string };

@Injectable()
export class ExcludedJuridictionsFinder {
  constructor(private readonly db: Db) {}

  async find(query: { memberIds: readonly string[] }): Promise<Map<string, Set<string>>> {
    assertPgParams(query.memberIds);

    const exclusions = await this.db.tx.excludedJuridiction.findMany({
      select: { juridictionId: true, userId: true } satisfies Prisma.ExcludedJuridictionSelect,
      where: { userId: { in: [...query.memberIds] } },
    });

    const byMemberId = new Map<string, Set<string>>();
    for (const { juridictionId, userId } of exclusions) {
      byMemberId.set(userId, (byMemberId.get(userId) ?? new Set()).add(juridictionId));
    }

    return byMemberId;
  }

  /** deactivated members included: a reporter deactivated since keeps the files they have */
  async findExcludingMembers(query: {
    formations: readonly MemberFormation[];
    juridictionIds: readonly string[];
  }): Promise<Map<string, ExcludingMember[]>> {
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
        user: { role: { in: memberRolesOf(query.formations).map(roleEnumToPrismaRoleEnum) } },
      },
    });

    const byJuridictionId = new Map<string, ExcludingMember[]>();
    for (const { juridictionId, user } of exclusions) {
      byJuridictionId.set(juridictionId, [...(byJuridictionId.get(juridictionId) ?? []), user]);
    }

    return byJuridictionId;
  }
}
