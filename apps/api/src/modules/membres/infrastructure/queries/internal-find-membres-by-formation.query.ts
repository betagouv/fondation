import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma, PrismaUserFonctionAuCsmEnum } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { formationToMembreRole } from '../../../shared/formation-to-membre-role';
import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import { prismaGenderEnumToGenderEnum } from '../../../shared/mappers/gender-enum.mapper';
import { prismaRoleEnumToRoleEnum, roleEnumToPrismaRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { RoleEnum } from '../../../shared/role.enum';
import { isMembre } from '../membre.utils';

@Injectable()
export class InternalFindMembresByFormationQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    formation: FormationEnum;
    includeIds?: readonly string[];
  }): Promise<InternalMembreListDto[]> {
    const roles = formationToMembreRole(query.formation);
    const users = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        id: true,
        lastName: true,
        role: true,
        sort: true,
        titre: true,
      } satisfies Prisma.UserSelect,
      where: {
        // the membres a document recorded stay offered for it, even deactivated since
        OR: [{ deactivatedAt: null }, { id: { in: [...(query.includeIds ?? [])] } }],
        role: { in: roles.map(roleEnumToPrismaRoleEnum) },
      },
    });

    return users.filter(isMembre).map((u) => ({
      firstName: u.firstName,
      fonctionAuCsm: u.fonctionAuCsm ?? null,
      gender: prismaGenderEnumToGenderEnum(u.gender),
      id: u.id,
      lastName: u.lastName,
      role: prismaRoleEnumToRoleEnum(u.role),
      sort: u.sort,
      titre: u.titre ?? null,
    }));
  }
}

export class InternalMembreListDto extends createZodDto(
  z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    gender: z.enum(GenderEnum),
    role: z.enum(RoleEnum),
    fonctionAuCsm: z.enum(PrismaUserFonctionAuCsmEnum).nullable(),
    titre: z.string().nullable(),
    sort: z.number(),
  }),
) {}
