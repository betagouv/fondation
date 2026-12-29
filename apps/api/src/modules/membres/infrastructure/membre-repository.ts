import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { makeId } from '../../../utils/id';
import { Db } from '../../framework/database';
import { prismaRoleEnumToRoleEnum } from '../../shared/mappers/role-enum.mapper';
import { MEMBRE_ROLES } from '../../shared/role.enum';
import {
  ExcludedMembreJuridictions,
  Membre,
  MembreTitreUpdated,
  MembreMagistratsExcluded,
} from '../domain/membre';

@Injectable()
export class MembreRepository {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(userId: string): Promise<Membre> {
    const user = await this.db.tx.user.findFirst({
      select: { id: true, role: true } satisfies Prisma.UserSelect,
      where: { id: userId, role: { in: MEMBRE_ROLES } },
    });

    if (!user) throw new NotFoundException({ userId });

    return Membre.from({
      id: user.id,
      role: prismaRoleEnumToRoleEnum(user.role),
      juridictionIds: new Set(),
    });
  }

  @Transactional()
  async findWithJuridictions(props: { userId: string; juridictionIds: readonly string[] }): Promise<Membre> {
    const membre = await this.find(props.userId);

    if (props.juridictionIds.length === 0) return membre;

    const juridictions = await this.db.tx.juridiction.findMany({
      select: { codejur: true } satisfies Prisma.JuridictionSelect,
      where: { codejur: { in: props.juridictionIds as string[] } },
    });

    return Membre.from({
      id: membre.id,
      role: membre.role,
      juridictionIds: new Set(juridictions.map(({ codejur }) => makeId('JuridictionId', codejur))),
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(membre: Membre): Promise<void> {
    for (const message of membre.messages) {
      if (message instanceof ExcludedMembreJuridictions)
        await this.persistExcludedMembreJuridictions(message);
      else if (message instanceof MembreTitreUpdated) await this.persistMembreTitreUpdated(message);
      else if (message instanceof MembreMagistratsExcluded)
        await this.persistMembreMagistratsExcluded(message);
      else assertNever(message);
    }
  }

  @Transactional()
  async findKnownMagistratIds(magistratIds: readonly string[]): Promise<Set<string>> {
    if (magistratIds.length === 0) return new Set();

    const magistrats = await this.db.tx.magistrat.findMany({
      select: { id: true } satisfies Prisma.MagistratSelect,
      where: { id: { in: [...magistratIds] } },
    });
    return new Set(magistrats.map(({ id }) => id));
  }

  private async persistMembreMagistratsExcluded(message: MembreMagistratsExcluded) {
    await this.db.tx.excludedMagistrat.deleteMany({ where: { userId: message.userId } });
    await this.db.tx.excludedMagistrat.createMany({
      data: message.magistratIds.map((magistratId) => ({ magistratId, userId: message.userId })),
    });
  }

  private persistExcludedMembreJuridictions(message: ExcludedMembreJuridictions) {
    return this.db.tx.user.update({
      where: { id: message.userId },
      data: {
        excludedJuridictionIds: {
          deleteMany: {},

          createMany: {
            skipDuplicates: true,
            data: message.juridictionIds.map((juridictionId) => ({
              juridictionId,
            })),
          },
        },
      },
    });
  }

  private persistMembreTitreUpdated(message: MembreTitreUpdated) {
    return this.db.tx.user.update({
      data: { titre: message.titre },
      where: { id: message.userId },
    });
  }
}
