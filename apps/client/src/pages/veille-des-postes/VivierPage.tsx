import { useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useParams } from 'react-router';
import { z } from 'zod';

import { VivierExportButton } from '@/features/veille-des-postes/components/VivierExportButton';
import { VivierNotFound } from '@/features/veille-des-postes/components/VivierNotFound';
import { VivierTable } from '@/features/veille-des-postes/components/VivierTable';
import { useVeilleDesPostesBreadcrumbRoot } from '@/features/veille-des-postes/hooks/useVeilleDesPostesBreadcrumbRoot';
import { useVeilleDesPostesSpace } from '@/features/veille-des-postes/hooks/useVeilleDesPostesSpace';
import { useVivierFilters } from '@/features/veille-des-postes/hooks/useVivierFilters';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DataTableCount } from '@/shared/ui/data-table';
import { isNotFound } from '@/utils/http-exception';
import { isSameVivierPost, useVivierQuery, type VivierPost } from '@queries/veille-des-postes.queries';

import {
  courDeCassationChamberOf,
  courDeCassationPositionOf,
  courDeCassationPositionPath,
} from './cour-de-cassation-position-paths';

/** the tab of the veille the vivier was reached from, which "Retour" and the breadcrumb lead back to */
type VeilleTab = { label: string; to: string };

function VivierPage(props: { post: VivierPost; veilleTab: VeilleTab }) {
  const { formatMessage } = useIntl();
  const { filters } = useVivierFilters();
  const query = useVivierQuery({ post: props.post, ...filters });
  const { error, isPending } = query;
  // a failed search or filter drops the placeholder data
  const lastReceived = useRef<{ data: typeof query.data; post: VivierPost }>(undefined);
  if (query.data) lastReceived.current = { data: query.data, post: props.post };
  const data =
    lastReceived.current && isSameVivierPost(lastReceived.current.post, props.post)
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
  if (!data?.post) return <VivierNotFound veilleTab={props.veilleTab.to} />;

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
          id="vivier-breadcrumb"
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
                {/* above the title since it runs over several lines for a profiled post */}
                <div className="fr-mb-2v flex items-center justify-between gap-4">
                  <p className="fr-text--lg fr-mb-0 font-medium text-(--text-title-blue-france)">
                    {props.veilleTab.label}
                  </p>
                  {data.applicationCount > 0 && <VivierExportButton filters={filters} post={props.post} />}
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
        <VivierTable filtersSlot={filtersSlot} post={props.post} postLabel={data.post.label} />
      </PinnedHeader>
    </>
  );
}

export function CourDAppelVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { juridictionId = '' } = useParams();

  return (
    <VivierPage
      post={{ juridictionId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: "Premiers présidents de cour d'appel et président du TSA" }),
        to: paths.VEILLE_DES_POSTES_COURS_D_APPEL,
      }}
    />
  );
}

export function TribunalJudiciaireVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { juridictionId = '' } = useParams();

  return (
    <VivierPage
      post={{ juridictionId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Présidents de TJ et de TPI' }),
        to: paths.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES,
      }}
    />
  );
}

export function CourDeCassationVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const position = courDeCassationPositionOf(useParams().position);
  if (!position) return <VivierNotFound veilleTab={paths.VEILLE_DES_POSTES_COUR_DE_CASSATION} />;

  return (
    <VivierPage
      post={{ chamber: null, position }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courDeCassationPositionPath(position, paths),
      }}
    />
  );
}

export function CourDeCassationProfiledPostVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { profiledPostId = '', ...params } = useParams();
  const position = courDeCassationPositionOf(params.position);
  if (!position) return <VivierNotFound veilleTab={paths.VEILLE_DES_POSTES_COUR_DE_CASSATION} />;
  // the API answers 400 rather than 404 to an id typed by hand that is not a UUID
  if (!z.uuid().safeParse(profiledPostId).success)
    return <VivierNotFound veilleTab={courDeCassationPositionPath(position, paths)} />;

  return (
    <VivierPage
      post={{ position, profiledPostId }}
      veilleTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courDeCassationPositionPath(position, paths),
      }}
    />
  );
}

export function CourDeCassationChamberVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const chamber = courDeCassationChamberOf(useParams().chamber);
  const veilleTab = {
    label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
    to: courDeCassationPositionPath('CHAMBER_PRESIDENT', paths),
  };
  if (!chamber) return <VivierNotFound veilleTab={veilleTab.to} />;

  return <VivierPage post={{ chamber, position: 'CHAMBER_PRESIDENT' }} veilleTab={veilleTab} />;
}
