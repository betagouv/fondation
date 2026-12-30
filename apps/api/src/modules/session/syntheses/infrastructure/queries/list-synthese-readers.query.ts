import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { AdminUserRole } from '../../../../administration/domain/admin-user-role';
import {
  labeledAdminUserRole,
  LabeledAdminUserRoleSchema,
} from '../../../../administration/infrastructure/dto/administration.dto';
import { Db } from '../../../../framework/database';
import { formationToMembreRole } from '../../../../shared/formation-to-membre-role';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import {
  prismaRoleEnumToRoleEnum,
  roleEnumToPrismaRoleEnum,
} from '../../../../shared/mappers/role-enum.mapper';
import { Synthese } from '../../domain/synthese';

/** a few dozen people at most, the membres of one formation and the secretariat: the list comes whole */
@Injectable()
export class ListSyntheseReadersQuery {
  constructor(private readonly db: Db) {}

  async handle(query: {
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<ListedSyntheseReadersDto> {
    const session = await this.db.tx.session.findUnique({
      select: {
        dossierDeNominations: {
          select: { synthese: { select: { readers: { select: { userId: true } } } } },
          where: { id: query.nominationFileId },
        },
        formation: true,
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });
    const synthese = session?.dossierDeNominations[0]?.synthese;
    if (!session || !synthese) throw new NotFoundException();

    const formation = prismaFormationEnumToFormationEnum(session.formation);
    const readerIds = synthese.readers.map(({ userId }) => userId);

    const users = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        id: true,
        lastName: true,
        role: true,
      } satisfies Prisma.UserSelect,
      where: {
        id: { not: query.userId },
        // a reader who no longer fits stays listed, for the author to remove them
        OR: [
          {
            deactivatedAt: null,
            isTechnical: false,
            role: {
              in: [...formationToMembreRole(formation), 'SECRETARIAT_GENERAL' as const].map(
                roleEnumToPrismaRoleEnum,
              ),
            },
          },
          { id: { in: readerIds } },
        ],
      },
    });

    return {
      items: Synthese.inReadingOrder(users, formation).map(
        ({ firstName, fonctionAuCsm, gender, id, lastName, role }) => ({
          displayedRole: labeledAdminUserRole(
            AdminUserRole.from({ fonctionAuCsm, role: prismaRoleEnumToRoleEnum(role) }).toString(),
            prismaGenderEnumToGenderEnum(gender),
          ),
          firstName,
          id,
          lastName,
        }),
      ),
    };
  }
}

export class ListedSyntheseReadersDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        displayedRole: LabeledAdminUserRoleSchema,
        firstName: z.string(),
        id: z.uuid(),
        lastName: z.string(),
      }),
    ),
  }),
) {}
