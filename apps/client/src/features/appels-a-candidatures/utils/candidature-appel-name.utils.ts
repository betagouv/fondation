import type { IntlShape } from 'react-intl';

import { formatDateOnly } from '@/utils/date-only.util';
import type { FoundCandidatureDto } from '@api/types';

/** two appels of the same type read alike: their publication tells them apart */
export function candidatureAppelNameOf(
  appel: Pick<FoundCandidatureDto['appel'], 'label' | 'publishedOn'>,
  formatMessage: IntlShape['formatMessage'],
): string {
  return appel.publishedOn
    ? formatMessage(
        { defaultMessage: '{appel} publié le {publishedOn}' },
        { appel: appel.label, publishedOn: formatDateOnly(appel.publishedOn) },
      )
    : appel.label;
}
