import { useIntl } from 'react-intl';

import { dateOnlyFromIso, type DateRange, formatDateOnly } from '@/utils/date-only.util';

export function useDateRangeMessage(range: DateRange): string {
  const { formatMessage } = useIntl();

  return formatMessage(
    { defaultMessage: 'Renseignez une date entre le {min} et le {max}' },
    { max: formatDateOnly(dateOnlyFromIso(range.max)), min: formatDateOnly(dateOnlyFromIso(range.min)) },
  );
}
