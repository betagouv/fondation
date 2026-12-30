import { PrismaRapportStateEnum } from '../../../generated/prisma/enums';
import { assertNever } from '../../../utils/assert-never';
import { RapportStateEnum } from '../rapport-state.enum';

export function rapportStateToPrismaRapportStateEnum(value: RapportStateEnum): PrismaRapportStateEnum {
  switch (value) {
    case 'EN_COURS':
      return 'EN_COURS';
    case 'NOUVEAU':
      return 'NOUVEAU';
    case 'PRET_A_SOUTENIR':
      return 'PRET_A_SOUTENIR';
    case 'SOUTENU':
      return 'SOUTENU';
    default:
      return assertNever(value);
  }
}

export function prismaRapportStateEnumToRapportState(value: PrismaRapportStateEnum): RapportStateEnum {
  switch (value) {
    case 'EN_COURS':
      return 'EN_COURS';
    case 'NOUVEAU':
      return 'NOUVEAU';
    case 'PRET_A_SOUTENIR':
      return 'PRET_A_SOUTENIR';
    case 'SOUTENU':
      return 'SOUTENU';
    default:
      return assertNever(value);
  }
}
