import type { IntlShape } from 'react-intl';

import { formatDateOnly } from '@/utils/date-only.util';
import type { FoundApplicationDto } from '@api/types';

/** two calls of the same type read alike: their publication tells them apart */
export function applicationCallNameOf(
  call: Pick<FoundApplicationDto['call'], 'label' | 'publishedOn'>,
  formatMessage: IntlShape['formatMessage'],
): string {
  return call.publishedOn
    ? formatMessage(
        { defaultMessage: '{call} publié le {publishedOn}' },
        { call: call.label, publishedOn: formatDateOnly(call.publishedOn) },
      )
    : call.label;
}
