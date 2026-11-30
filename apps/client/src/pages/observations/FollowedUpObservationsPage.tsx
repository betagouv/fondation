import clsx from 'clsx';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { matchPath, Outlet, useLocation } from 'react-router';

import { PinnedHeader } from '@/shared/components/pinned-header';
import { FormationEnumMessages } from '@/shared/enums/formation.enum';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { LinkTab, LinkTabs } from '@/shared/ui/link-tabs';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { capitalize } from '@/utils/string.utils';

import type { FollowedUpObservationsOutletContext } from './followed-up-observations-outlet-context.type';

// the title, the filters and the tabs stay in place from one tab to the other, the focus on the tab with them
export function FollowedUpObservationsPage() {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const { pathname } = useLocation();
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [titleSlot, setTitleSlot] = useState<HTMLSpanElement | null>(null);
  const [exportSlot, setExportSlot] = useState<HTMLDivElement | null>(null);

  const tabs = [
    {
      label: capitalize(formatMessage(FormationEnumMessages.SIEGE)),
      to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE,
    },
    {
      label: capitalize(formatMessage(FormationEnumMessages.PARQUET)),
      to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_PARQUET,
    },
  ];
  const currentTab = tabs.find((tab) => matchPath({ end: false, path: tab.to }, pathname));

  return (
    <div className="fr-container fr-pt-8v fr-pb-16v">
      <Breadcrumb
        ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du suivi des observations" })}
        breadcrumb={{
          currentPageLabel: currentTab?.label ?? formatMessage({ defaultMessage: 'Suivi des observations' }),
          segments: breadcrumbRoot,
        }}
        id="followed-up-observations-breadcrumb"
      />
      <PinnedHeader
        bar={(isPinned) => (
          <div className={clsx('flex flex-col gap-y-6', { 'fr-container': isPinned })}>
            <div className="flex items-center justify-between gap-4">
              <h1 className="fr-h3 fr-mb-0">
                <FormattedMessage defaultMessage="Suivi des observations" />
                <span ref={setTitleSlot} />
              </h1>
              <div ref={setExportSlot} />
            </div>
            <div className="min-h-10" ref={setFiltersSlot} />
            <LinkTabs ariaLabel={formatMessage({ defaultMessage: 'Formations du suivi des observations' })}>
              {/* the filters and the sort follow from one tab to the other, the list restarts from its top */}
              {tabs.map((tab) => (
                <LinkTab keepsQuery key={tab.to} label={tab.label} to={tab.to} />
              ))}
            </LinkTabs>
          </div>
        )}
        barClassName="fr-pb-2v"
        contentClassName="flex flex-col gap-y-6"
        pinnedBarClassName="fr-pt-6v"
      >
        <Outlet
          context={{ exportSlot, filtersSlot, titleSlot } satisfies FollowedUpObservationsOutletContext}
        />
      </PinnedHeader>
    </div>
  );
}
