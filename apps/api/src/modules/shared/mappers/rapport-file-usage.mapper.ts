import { PrismaRapportFileUsageEnum } from '../../../generated/prisma/enums';
import { assertNever } from '../../../utils/assert-never';
import { RapportFileUsageEnum } from '../rapport-file-usage.enum';

export function prismaRapportFileUsageEnumToRapportFileUsage(
  value: PrismaRapportFileUsageEnum,
): RapportFileUsageEnum {
  switch (value) {
    case 'ATTACHMENT':
      return 'ATTACHMENT';
    case 'EMBEDDED_SCREENSHOT':
      return 'EMBEDDED_SCREENSHOT';
    default:
      return assertNever(value);
  }
}
