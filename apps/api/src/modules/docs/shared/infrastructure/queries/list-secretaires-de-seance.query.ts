import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { GenderEnum } from '../../../../shared/gender.enum';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import {
  isSecretaireGeneralOrAdjoint,
  SECRETAIRE_GENERAL_FONCTIONS,
} from '../../../../shared/user-fonction-au-csm.enum';

@Injectable()
export class ListSecretairesDeSeanceQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedSecretairesDeSeanceDto> {
    const secretairesDeSeance = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        id: true,
        lastName: true,
        titre: true,
      } satisfies Prisma.UserSelect,
      where: {
        deactivatedAt: null,
        fonctionAuCsm: { in: [...SECRETAIRE_GENERAL_FONCTIONS] },
        isTechnical: false,
      },
    });

    return {
      items: secretairesDeSeance.flatMap(({ fonctionAuCsm, gender, ...s }) =>
        isSecretaireGeneralOrAdjoint(fonctionAuCsm)
          ? [{ ...s, fonctionAuCsm, gender: prismaGenderEnumToGenderEnum(gender) }]
          : [],
      ),
    };
  }
}

export class ListedSecretairesDeSeanceDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        titre: z.string().nullable(),
        fonctionAuCsm: z.enum(SECRETAIRE_GENERAL_FONCTIONS),
        gender: z.enum(GenderEnum),
      }),
    ),
  }),
) {}
