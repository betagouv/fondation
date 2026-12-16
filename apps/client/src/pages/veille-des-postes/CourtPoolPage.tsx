import { useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useParams } from 'react-router';

import { CourtPoolNotFound } from '@/features/veille-des-postes/components/CourtPoolNotFound';
import { CourtPoolTable } from '@/features/veille-des-postes/components/CourtPoolTable';
import { useCourtPoolFilters } from '@/features/veille-des-postes/hooks/useCourtPoolFilters';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DataTableCount } from '@/shared/ui/data-table';
import { isNotFound } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useCourtPoolQuery } from '@queries/veille-des-postes.queries';

/** the tab of the veille the pool was reached from, which "Retour" and the breadcrumb lead back to */
type VeilleTab = { label: string; to: string };

function CourtPoolPage(props: { veilleTab: VeilleTab }) {
  const { formatMessage } = useIntl();
  const { courtId = '' } = useParams();
  const { filters } = useCourtPoolFilters();
  const query = useCourtPoolQuery({ courtId, ...filters });
  const { error, isPending } = query;
  // a failed search or filter drops the placeholder data
  const lastReceived = useRef(query.data);
  if (query.data) lastReceived.current = query.data;
  const data = query.data ?? (lastReceived.current?.court?.id === courtId ? lastReceived.current : undefined);
  const breadcrumbRoot = useBreadcrumbRoot();
  const { onBackLinkClick } = useBackThroughHistory();
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);

  if (isPending) {
    return (
      <div className="fr-container fr-mt-8v">
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }
  if (error && !isNotFound(error) && !data) throw error;
  if (!data?.court) return <CourtPoolNotFound veilleTab={props.veilleTab.to} />;

  const title = formatMessage(
    { defaultMessage: 'Candidatures en cours - {court}' },
    { court: data.court.label },
  );

  return (
    <>
      <div className="fr-container">
        <Breadcrumb
          ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane des candidatures en cours" })}
          breadcrumb={{
            currentPageLabel: title,
            segments: [
              ...breadcrumbRoot,
              { label: formatMessage({ defaultMessage: 'Veille des postes' }), to: props.veilleTab.to },
            ],
          }}
          className="fr-mt-8v fr-mb-0"
          id="court-pool-breadcrumb"
        />
      </div>
      <PinnedHeader
        bar={
          <div className="fr-container flex flex-col gap-y-4">
            <div className="flex items-start">
              <div className="fr-pr-8v shrink-0">
                <Link
                  className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
                  onClick={onBackLinkClick}
                  to={props.veilleTab.to}
                >
                  <FormattedMessage defaultMessage="Retour" />
                </Link>
              </div>
              <div className="min-w-0 flex-1">
                <p className="fr-text--lg fr-mb-2v font-medium text-(--text-title-blue-france)">
                  {props.veilleTab.label}
                </p>
                <h1 className="fr-h3 fr-mb-0">
                  {title}
                  <DataTableCount loaded={data.items.length} total={data.totalCount} />
                </h1>
              </div>
            </div>
            <div className="min-h-10" ref={setFiltersSlot} />
          </div>
        }
        barClassName="fr-pt-6v"
        contentClassName="fr-container fr-mt-6v fr-mb-8v"
      >
        <CourtPoolTable courtId={courtId} courtLabel={data.court.label} filtersSlot={filtersSlot} />
      </PinnedHeader>
    </>
  );
}

export function CourtOfAppealPoolPage() {
  const { formatMessage } = useIntl();

  return (
    <CourtPoolPage
      veilleTab={{
        label: formatMessage({ defaultMessage: "Premiers présidents de cour d'appel et président du TSA" }),
        to: ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURTS_OF_APPEAL,
      }}
    />
  );
}

export function JudicialCourtPoolPage() {
  const { formatMessage } = useIntl();

  return (
    <CourtPoolPage
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Présidents de TJ et de TPI' }),
        to: ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_JUDICIAL_COURTS,
      }}
    />
  );
}
