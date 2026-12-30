import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { fullname } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { prismaGenderEnumToGenderEnum } from '../../../shared/mappers/gender-enum.mapper';
import { prismaRoleEnumToRoleEnum } from '../../../shared/mappers/role-enum.mapper';
import { EXCLUSIVE_FONCTIONS_AU_CSM } from '../../../shared/user-fonction-au-csm.enum';
import { AdminUserRole } from '../../domain/admin-user-role';
import { labeledAdminUserRole, LabeledAdminUserRoleSchema } from '../dto/administration.dto';

@Injectable()
export class ListFonctionsAuCsmAttribueesQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedFonctionsAuCsmAttribueesDto> {
    const users = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        id: true,
        lastName: true,
        role: true,
      } satisfies Prisma.UserSelect,
      where: { fonctionAuCsm: { in: [...EXCLUSIVE_FONCTIONS_AU_CSM] } },
    });

    return {
      items: users.map((user) => {
        const role = AdminUserRole.from({
          fonctionAuCsm: user.fonctionAuCsm,
          role: prismaRoleEnumToRoleEnum(user.role),
        });

        const gender = prismaGenderEnumToGenderEnum(user.gender);

        return {
          role: labeledAdminUserRole(role.toString(), gender),
          user: {
            id: user.id,
            name: fullname(user),
            nextRole: labeledAdminUserRole(role.fonctionAuCsmRetiree().toString(), gender),
          },
        };
      }),
    };
  }
}

export class ListedFonctionsAuCsmAttribueesDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        role: LabeledAdminUserRoleSchema,
        user: z.object({
          id: z.string(),
          name: z.string(),
          nextRole: LabeledAdminUserRoleSchema,
        }),
      }),
    ),
  }),
) {}
