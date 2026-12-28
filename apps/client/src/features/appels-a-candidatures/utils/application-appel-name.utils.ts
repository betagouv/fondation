import type { IntlShape } from 'react-intl';

import { formatDateOnly } from '@/utils/date-only.util';
import type { FoundApplicationDto } from '@api/types';

/** two appels of the same type read alike: their publication tells them apart */
export function applicationAppelNameOf(
  appel: Pick<FoundApplicationDto['appel'], 'label' | 'publishedOn'>,
  formatMessage: IntlShape['formatMessage'],
): string {
  return appel.publishedOn
    ? formatMessage(
        { defaultMessage: '{appel} publié le {publishedOn}' },
        { appel: appel.label, publishedOn: formatDateOnly(appel.publishedOn) },
      )
    : appel.label;
}
