import { useIntl } from 'react-intl';

import { FollowedUpObservationsTable } from '@/features/observations/components/FollowedUpObservationsTable';
import { type FormationEnum, FormationEnumMessages } from '@/shared/enums/formation.enum';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { LinkTab, LinkTabs } from '@/shared/ui/link-tabs';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { capitalize } from '@/utils/string.utils';

function FollowedUpObservationsPage(props: { formation: FormationEnum }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const tabs = [
    {
      formation: 'SIEGE',
      label: capitalize(formatMessage(FormationEnumMessages.SIEGE)),
      to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE,
    },
    {
      formation: 'PARQUET',
      label: capitalize(formatMessage(FormationEnumMessages.PARQUET)),
      to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_PARQUET,
    },
  ] satisfies { formation: FormationEnum; label: string; to: string }[];

  return (
    <div className="fr-container fr-pt-8v fr-pb-16v">
      <Breadcrumb
        ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du suivi des observations" })}
        breadcrumb={{
          currentPageLabel: tabs.find((tab) => tab.formation === props.formation)!.label,
          segments: [
            ...breadcrumbRoot,
            {
              label: formatMessage({ defaultMessage: 'Suivi des observations' }),
              to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS,
            },
          ],
        }}
        id="followed-up-observations-breadcrumb"
      />
      <FollowedUpObservationsTable
        formation={props.formation}
        tabs={
          <LinkTabs ariaLabel={formatMessage({ defaultMessage: 'Formations du suivi des observations' })}>
            {/* the filters and the sort follow from one tab to the other, the list restarts from its top */}
            {tabs.map((tab) => (
              <LinkTab keepsQuery key={tab.to} label={tab.label} to={tab.to} />
            ))}
          </LinkTabs>
        }
      />
    </div>
  );
}

export function SiegeFollowedUpObservationsPage() {
  return <FollowedUpObservationsPage formation="SIEGE" />;
}

export function ParquetFollowedUpObservationsPage() {
  return <FollowedUpObservationsPage formation="PARQUET" />;
}
