import { PrismaPrioriteEnum } from '../../../generated/prisma/enums';
import { assertNever } from '../../../utils/assert-never';
import { PrioriteEnum } from '../priorite.enum';

export function prismaPrioriteEnumToPrioriteEnum(value: PrismaPrioriteEnum): PrioriteEnum {
  switch (value) {
    case 'ETOILE':
      return 'ETOILE';
    case 'OUTRE_MER':
      return 'OUTRE_MER';
    case 'PROFILE':
      return 'PROFILE';
    default:
      return assertNever(value);
  }
}

export function prioriteEnumToPrismaPrioriteEnum(value: PrioriteEnum): PrismaPrioriteEnum {
  switch (value) {
    case 'ETOILE':
      return 'ETOILE';
    case 'OUTRE_MER':
      return 'OUTRE_MER';
    case 'PROFILE':
      return 'PROFILE';
    default:
      return assertNever(value);
  }
}

export const PrioriteEnumLabels: Record<PrioriteEnum, string> = {
  ETOILE: 'Étoilé',
  OUTRE_MER: 'Outre-mer',
  PROFILE: 'Profilé',
};
