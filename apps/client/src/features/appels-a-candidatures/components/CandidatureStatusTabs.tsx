import { Tabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import {
  ATTACHED_TABS_STICKY_CLASS_NAME,
  AttachedTabCount,
  attachedTabClassName,
  useAttachedTabsHeight,
} from '@/shared/ui/link-tabs';
import type { CandidatureStatus, ListedCandidatureStatus } from '@queries/appels-a-candidatures.queries';

import { CANDIDATURE_STATUS_COUNT_COLORS } from './CandidatureBadges';

const TAB_LABELS = defineMessages({
  ACTIVE: { defaultMessage: 'Actives' },
  ALL: { defaultMessage: 'Toutes' },
  CLOSED: { defaultMessage: 'Closes' },
  INACTIVE: { defaultMessage: 'Retirées' },
} satisfies Record<ListedCandidatureStatus, { defaultMessage: string }>);

function CandidatureStatusTab(props: {
  count: number | undefined;
  countClassName?: string;
  value: ListedCandidatureStatus;
}) {
  return (
    <Tabs.Tab
      className={({ active }) => clsx('flex-auto', attachedTabClassName({ isActive: active }))}
      render={(tabProps, { active }) => (
        <button {...tabProps} type="button">
          <FormattedMessage {...TAB_LABELS[props.value]} />
          <AttachedTabCount className={props.countClassName} count={props.count} isActive={active} />
        </button>
      )}
      value={props.value}
    />
  );
}

export function CandidatureStatusTabs(props: {
  statuses: { count: number; id: CandidatureStatus }[] | undefined;
}) {
  const { formatMessage } = useIntl();
  const stickyRef = useAttachedTabsHeight();

  return (
    <Tabs.List
      activateOnFocus
      aria-label={formatMessage({ defaultMessage: 'Statut des candidatures' })}
      className={clsx('flex min-h-10 w-full gap-1', ATTACHED_TABS_STICKY_CLASS_NAME)}
      ref={stickyRef}
    >
      {(['ACTIVE', 'INACTIVE', 'CLOSED'] as const).map((status) => (
        <CandidatureStatusTab
          count={props.statuses?.find(({ id }) => id === status)?.count}
          countClassName={CANDIDATURE_STATUS_COUNT_COLORS[status]}
          key={status}
          value={status}
        />
      ))}
      <CandidatureStatusTab
        count={props.statuses?.reduce((total, { count }) => total + count, 0)}
        value="ALL"
      />
    </Tabs.List>
  );
}
