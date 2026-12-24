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
export class ListFonctionAuCsmHoldersQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedFonctionAuCsmHoldersDto> {
    const holders = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        gender: true,
        id: true,
        lastName: true,
        role: true,
        fonctionAuCsm: true,
      } satisfies Prisma.UserSelect,
      where: { fonctionAuCsm: { in: [...EXCLUSIVE_FONCTIONS_AU_CSM] } },
    });

    return {
      items: holders.map((holder) => {
        const role = AdminUserRole.from({
          fonctionAuCsm: holder.fonctionAuCsm,
          role: prismaRoleEnumToRoleEnum(holder.role),
        });

        const gender = prismaGenderEnumToGenderEnum(holder.gender);

        return {
          holder: {
            id: holder.id,
            name: fullname(holder),
            nextRole: labeledAdminUserRole(role.fonctionAuCsmTakenBack().toString(), gender),
          },
          role: labeledAdminUserRole(role.toString(), gender),
        };
      }),
    };
  }
}

export class ListedFonctionAuCsmHoldersDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        holder: z.object({
          id: z.string(),
          name: z.string(),
          nextRole: LabeledAdminUserRoleSchema,
        }),
        role: LabeledAdminUserRoleSchema,
      }),
    ),
  }),
) {}
