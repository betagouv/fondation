import { Tabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import {
  ATTACHED_TABS_STICKY_CLASS_NAME,
  AttachedTabCount,
  attachedTabClassName,
  useAttachedTabsHeight,
} from '@/shared/ui/link-tabs';
import type { ApplicationStatus, ListedApplicationStatus } from '@queries/calls-for-applications.queries';

import { APPLICATION_STATUS_COUNT_COLORS } from './ApplicationBadges';

const TAB_LABELS = defineMessages({
  ACTIVE: { defaultMessage: 'Actives' },
  ALL: { defaultMessage: 'Toutes' },
  CLOSED: { defaultMessage: 'Closes' },
  INACTIVE: { defaultMessage: 'Retirées' },
} satisfies Record<ListedApplicationStatus, { defaultMessage: string }>);

function ApplicationStatusTab(props: {
  count: number | undefined;
  countClassName?: string;
  value: ListedApplicationStatus;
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

export function ApplicationStatusTabs(props: {
  statuses: { count: number; id: ApplicationStatus }[] | undefined;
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
        <ApplicationStatusTab
          count={props.statuses?.find(({ id }) => id === status)?.count}
          countClassName={APPLICATION_STATUS_COUNT_COLORS[status]}
          key={status}
          value={status}
        />
      ))}
      <ApplicationStatusTab
        count={props.statuses?.reduce((total, { count }) => total + count, 0)}
        value="ALL"
      />
    </Tabs.List>
  );
}
