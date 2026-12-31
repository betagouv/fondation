import { assertNever } from '../../../utils/assert-never';
import { FormationEnum } from '../formation.enum';

export function formationLabel(value: FormationEnum): string {
  switch (value) {
    case 'PARQUET':
      return 'Parquet';
    case 'SIEGE':
      return 'Siège';

    default:
      return assertNever(value);
  }
}
