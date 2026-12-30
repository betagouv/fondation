import { FormattedMessage } from 'react-intl';

import { PropositionLockEnumMessages } from '@/shared/enums/proposition-lock.enum';
import { AlertBanner } from '@/shared/ui/alert-banner';
import type { SessionPropositionLockedReason } from '@queries/nomination-sessions.queries';

const BANNER_LAYOUT = '-mx-8 px-8 py-4';

export function FrozenPropositionBanner(props: {
  lockedReason: NonNullable<SessionPropositionLockedReason>;
}) {
  return (
    <AlertBanner
      align="center"
      className={BANNER_LAYOUT}
      icon="fr-icon-lock-line"
      message={<FormattedMessage {...PropositionLockEnumMessages[props.lockedReason]} />}
      tone="neutral"
    />
  );
}
