import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { PrismaUserFonctionAuCsmEnum } from '../../../../generated/prisma/enums';
import { Db } from '../../../framework/database';
import { GenderEnum } from '../../../shared/gender.enum';
import { prismaGenderEnumToGenderEnum } from '../../../shared/mappers/gender-enum.mapper';
import { prismaRoleEnumToRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { RoleEnum } from '../../../shared/role.enum';
import { MEMBRE_ROLES } from '../../../shared/role.enum';
import { isMembre } from '../membre.utils';

@Injectable()
export class InternalGetMembreQuery {
  constructor(private db: Db) {}

  @Transactional()
  async handle(query: { id: string }): Promise<InternalMembreDto> {
    const membre = await this.db.tx.user.findUnique({
      where: { id: query.id, role: { in: MEMBRE_ROLES } },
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
    });

    if (!membre || !isMembre(membre)) throw new NotFoundException();

    return {
      ...membre,
      role: prismaRoleEnumToRoleEnum(membre.role),
      gender: prismaGenderEnumToGenderEnum(membre.gender),
    };
  }
}

export class InternalMembreDto extends createZodDto(
  z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    gender: z.enum(GenderEnum),
    role: z.enum(RoleEnum),
    titre: z.string().nullable(),
    fonctionAuCsm: z.enum(PrismaUserFonctionAuCsmEnum).nullable(),
    sort: z.number(),
  }),
) {}
