import Badge from '@codegouvfr/react-dsfr/Badge';
import Tabs from '@codegouvfr/react-dsfr/Tabs';
import { memo, useCallback, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Outlet, useMatch, useNavigate } from 'react-router';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  useListNoticesDeRestitutionARestituerQuery,
  useListNoticesDeRestitutionOrdresDuJourQuery,
  useListNoticesDeRestitutionRestitueQuery,
} from '@queries/ordre-du-jour.queries';

const TAB_PATHS = {
  aRestituer: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER,
  ordresDuJour: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_ORDRES_DU_JOUR,
  restitue: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_RESTITUE,
};

const NoticesDeRestitutionBreadcrumb = memo(function NoticesDeRestitutionBreadcrumb() {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();

  return (
    <Breadcrumb
      ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane des restitutions DSJ" })}
      breadcrumb={{
        currentPageLabel: formatMessage({ defaultMessage: `Restitutions` }),
        segments: breadcrumbRoot,
      }}
      id="notices-de-restitution-breadcrumb"
    />
  );
});

export function NoticesDeRestitutionTabsPage() {
  const navigate = useNavigate();
  const { formatMessage } = useIntl();

  const ordresDuJourPathMatch = useMatch(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_ORDRES_DU_JOUR);
  const restituePathMatch = useMatch(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_RESTITUE);

  const { data: ordresDuJour } = useListNoticesDeRestitutionOrdresDuJourQuery();
  const { data: noticesDeRestitution } = useListNoticesDeRestitutionARestituerQuery();
  const { data: restitue } = useListNoticesDeRestitutionRestitueQuery();

  const tabId =
    ordresDuJourPathMatch !== null ? 'ordresDuJour' : restituePathMatch !== null ? 'restitue' : 'aRestituer';
  const onTabChange = useCallback(
    (tabId: string) => navigate(generatePath(TAB_PATHS[tabId as keyof typeof TAB_PATHS])),
    [navigate],
  );

  const counter = (label: ReactNode[]) => (
    <Badge as="span" className="fr-ml-1v" small>
      {label}
    </Badge>
  );

  const tabLabelOrdresDuJour = formatMessage(
    {
      defaultMessage: `{count, plural,
        =0 {Ordres du jour}
        one {Ordre du jour <counter>{count}</counter>}
        other {Ordres du jour <counter>{count}</counter>}}`,
    },
    { count: (ordresDuJour?.items ?? []).length, counter },
  );
  const tabLabelARestituer = formatMessage(
    {
      defaultMessage: `{count, plural,
        =0 {Notices à restituer}
        one {Notice à restituer <counter>{count}</counter>}
        other {Notices à restituer <counter>{count}</counter>}}`,
    },
    { count: (noticesDeRestitution?.items ?? []).length, counter },
  );
  const tabLabelRestitue = formatMessage(
    {
      defaultMessage: `{count, plural,
        =0 {Notices restituées}
        one {Notice restituée <counter>{count}</counter>}
        other {Notices restituées <counter>{count}</counter>}}`,
    },
    { count: restitue?.totalCount ?? 0, counter },
  );

  return (
    <div className="fr-pt-8v fr-pb-8v grow bg-(--background-alt-grey)">
      <div className="fr-container">
        <NoticesDeRestitutionBreadcrumb />
        <h1 className="fr-h3 fr-mb-8v">
          <FormattedMessage defaultMessage="Restitutions" />
        </h1>

        <Tabs
          classes={{ panel: 'ring-(--border-default-grey) ring-1' }}
          className="shadow-none! before:shadow-none!"
          onTabChange={onTabChange}
          selectedTabId={tabId}
          tabs={[
            { label: tabLabelOrdresDuJour, tabId: 'ordresDuJour' },
            { label: tabLabelARestituer, tabId: 'aRestituer' },
            { label: tabLabelRestitue, tabId: 'restitue' },
          ]}
        >
          <Outlet />
        </Tabs>
      </div>
    </div>
  );
}
