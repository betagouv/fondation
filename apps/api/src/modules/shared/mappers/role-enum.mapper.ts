import { PrismaRoleEnum } from '../../../generated/prisma/enums';
import { assertNever } from '../../../utils/assert-never';
import type { RoleEnum } from '../role.enum';

export function prismaRoleEnumToRoleEnum(value: PrismaRoleEnum): RoleEnum {
  switch (value) {
    case PrismaRoleEnum.MEMBRE_DU_SIEGE:
      return 'MEMBRE_DU_SIEGE';
    case PrismaRoleEnum.MEMBRE_DU_PARQUET:
      return 'MEMBRE_DU_PARQUET';
    case PrismaRoleEnum.MEMBRE_COMMUN:
      return 'MEMBRE_COMMUN';
    case PrismaRoleEnum.SECRETARIAT_GENERAL:
      return 'SECRETARIAT_GENERAL';
    default:
      return assertNever(value);
  }
}

export function roleEnumToPrismaRoleEnum(value: RoleEnum): PrismaRoleEnum {
  switch (value) {
    case 'MEMBRE_DU_SIEGE':
      return PrismaRoleEnum.MEMBRE_DU_SIEGE;
    case 'MEMBRE_DU_PARQUET':
      return PrismaRoleEnum.MEMBRE_DU_PARQUET;
    case 'MEMBRE_COMMUN':
      return PrismaRoleEnum.MEMBRE_COMMUN;
    case 'SECRETARIAT_GENERAL':
      return PrismaRoleEnum.SECRETARIAT_GENERAL;
    default:
      return assertNever(value);
  }
}
