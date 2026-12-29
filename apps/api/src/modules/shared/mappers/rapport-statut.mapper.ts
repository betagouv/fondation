import { PrismaRapportStateEnum } from '../../../generated/prisma/enums';
import { assertNever } from '../../../utils/assert-never';
import { RapportStateEnum } from '../rapport-state.enum';

export function rapportStateToPrismaRapportStateEnum(value: RapportStateEnum): PrismaRapportStateEnum {
  switch (value) {
    case 'IN_PROGRESS':
      return 'IN_PROGRESS';
    case 'NEW':
      return 'NEW';
    case 'READY_TO_SUPPORT':
      return 'READY_TO_SUPPORT';
    case 'SUPPORTED':
      return 'SUPPORTED';
    default:
      return assertNever(value);
  }
}

export function prismaRapportStateEnumToRapportState(value: PrismaRapportStateEnum): RapportStateEnum {
  switch (value) {
    case 'IN_PROGRESS':
      return 'IN_PROGRESS';
    case 'NEW':
      return 'NEW';
    case 'READY_TO_SUPPORT':
      return 'READY_TO_SUPPORT';
    case 'SUPPORTED':
      return 'SUPPORTED';
    default:
      return assertNever(value);
  }
}
