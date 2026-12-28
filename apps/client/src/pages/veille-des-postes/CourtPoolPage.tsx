import { useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useParams } from 'react-router';
import { z } from 'zod';

import { CourtPoolExportButton } from '@/features/veille-des-postes/components/CourtPoolExportButton';
import { CourtPoolNotFound } from '@/features/veille-des-postes/components/CourtPoolNotFound';
import { CourtPoolTable } from '@/features/veille-des-postes/components/CourtPoolTable';
import { useCourtPoolFilters } from '@/features/veille-des-postes/hooks/useCourtPoolFilters';
import { useVeilleDesPostesBreadcrumbRoot } from '@/features/veille-des-postes/hooks/useVeilleDesPostesBreadcrumbRoot';
import { useVeilleDesPostesSpace } from '@/features/veille-des-postes/hooks/useVeilleDesPostesSpace';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DataTableCount } from '@/shared/ui/data-table';
import { isNotFound } from '@/utils/http-exception';
import { isSamePoolPost, type PoolPost, useCourtPoolQuery } from '@queries/veille-des-postes.queries';

import {
  courtOfCassationChamberOf,
  courtOfCassationPositionOf,
  courtOfCassationPositionPath,
} from './court-of-cassation-position-paths';

/** the tab of the veille the pool was reached from, which "Retour" and the breadcrumb lead back to */
type VeilleTab = { label: string; to: string };

function CourtPoolPage(props: { post: PoolPost; veilleTab: VeilleTab }) {
  const { formatMessage } = useIntl();
  const { filters } = useCourtPoolFilters();
  const query = useCourtPoolQuery({ post: props.post, ...filters });
  const { error, isPending } = query;
  // a failed search or filter drops the placeholder data
  const lastReceived = useRef<{ data: typeof query.data; post: PoolPost }>(undefined);
  if (query.data) lastReceived.current = { data: query.data, post: props.post };
  const data =
    lastReceived.current && isSamePoolPost(lastReceived.current.post, props.post)
      ? (query.data ?? lastReceived.current.data)
      : query.data;
  const breadcrumbRoot = useVeilleDesPostesBreadcrumbRoot();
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
  if (!data?.post) return <CourtPoolNotFound veilleTab={props.veilleTab.to} />;

  const title = formatMessage(
    { defaultMessage: 'Candidatures en cours - {post}' },
    { post: data.post.label },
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
          <div className="fr-container flex flex-col gap-y-8">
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
                {/* above the title, which runs over several lines for a profiled post */}
                <div className="fr-mb-2v flex items-center justify-between gap-4">
                  <p className="fr-text--lg fr-mb-0 font-medium text-(--text-title-blue-france)">
                    {props.veilleTab.label}
                  </p>
                  {data.applicationCount > 0 && <CourtPoolExportButton filters={filters} post={props.post} />}
                </div>
                <h1 className="fr-h4 fr-mb-0">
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
        <CourtPoolTable filtersSlot={filtersSlot} post={props.post} postLabel={data.post.label} />
      </PinnedHeader>
    </>
  );
}

export function CourtOfAppealPoolPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { courtId = '' } = useParams();

  return (
    <CourtPoolPage
      post={{ courtId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: "Premiers présidents de cour d'appel et président du TSA" }),
        to: paths.VEILLE_DES_POSTES_COURTS_OF_APPEAL,
      }}
    />
  );
}

export function JudicialCourtPoolPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { courtId = '' } = useParams();

  return (
    <CourtPoolPage
      post={{ courtId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Présidents de TJ et de TPI' }),
        to: paths.VEILLE_DES_POSTES_JUDICIAL_COURTS,
      }}
    />
  );
}

export function CourtOfCassationPoolPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const position = courtOfCassationPositionOf(useParams().position);
  if (!position) return <CourtPoolNotFound veilleTab={paths.VEILLE_DES_POSTES_COURT_OF_CASSATION} />;

  return (
    <CourtPoolPage
      post={{ chamber: null, position }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courtOfCassationPositionPath(position, paths),
      }}
    />
  );
}

export function CourtOfCassationProfiledPostPoolPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { profiledPostId = '', ...params } = useParams();
  const position = courtOfCassationPositionOf(params.position);
  if (!position) return <CourtPoolNotFound veilleTab={paths.VEILLE_DES_POSTES_COURT_OF_CASSATION} />;
  // the API answers 400 rather than 404 to an id typed by hand that is not a UUID
  if (!z.uuid().safeParse(profiledPostId).success)
    return <CourtPoolNotFound veilleTab={courtOfCassationPositionPath(position, paths)} />;

  return (
    <CourtPoolPage
      post={{ position, profiledPostId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courtOfCassationPositionPath(position, paths),
      }}
    />
  );
}

export function CourtOfCassationChamberPoolPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const chamber = courtOfCassationChamberOf(useParams().chamber);
  const veilleTab = {
    label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
    to: courtOfCassationPositionPath('CHAMBER_PRESIDENT', paths),
  };
  if (!chamber) return <CourtPoolNotFound veilleTab={veilleTab.to} />;

  return <CourtPoolPage post={{ chamber, position: 'CHAMBER_PRESIDENT' }} veilleTab={veilleTab} />;
}
