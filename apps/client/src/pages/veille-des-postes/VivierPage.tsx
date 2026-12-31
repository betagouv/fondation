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
import { isSameVivierPoste, useVivierQuery, type VivierPoste } from '@queries/veille-des-postes.queries';

import {
  courDeCassationChambreOf,
  courDeCassationFonctionOf,
  courDeCassationFonctionPath,
} from './cour-de-cassation-fonction-paths';

/** the tab of the veille des postes the vivier was reached from, which "Retour" and the breadcrumb lead back to */
type VeilleDesPostesTab = { label: string; to: string };

function VivierPage(props: { poste: VivierPoste; veilleDesPostesTab: VeilleDesPostesTab }) {
  const { formatMessage } = useIntl();
  const { filters } = useVivierFilters();
  const query = useVivierQuery({ poste: props.poste, ...filters });
  const { error, isPending } = query;
  // a failed search or filter drops the placeholder data
  const lastReceived = useRef<{ data: typeof query.data; poste: VivierPoste }>(undefined);
  if (query.data) lastReceived.current = { data: query.data, poste: props.poste };
  const data =
    lastReceived.current && isSameVivierPoste(lastReceived.current.poste, props.poste)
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
  if (!data?.poste) return <VivierNotFound veilleDesPostesTab={props.veilleDesPostesTab.to} />;

  const title = formatMessage(
    { defaultMessage: 'Candidatures en cours - {poste}' },
    { poste: data.poste.label },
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
              {
                label: formatMessage({ defaultMessage: 'Veille des postes' }),
                to: props.veilleDesPostesTab.to,
              },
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
                  to={props.veilleDesPostesTab.to}
                >
                  <FormattedMessage defaultMessage="Retour" />
                </Link>
              </div>
              <div className="min-w-0 flex-1">
                {/* above the title since it runs over several lines for a profiled poste */}
                <div className="fr-mb-2v flex items-center justify-between gap-4">
                  <p className="fr-text--lg fr-mb-0 font-medium text-(--text-title-blue-france)">
                    {props.veilleDesPostesTab.label}
                  </p>
                  {data.candidatureCount > 0 && <VivierExportButton filters={filters} poste={props.poste} />}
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
        <VivierTable filtersSlot={filtersSlot} poste={props.poste} posteLabel={data.poste.label} />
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
      poste={{ juridictionId }}
      veilleDesPostesTab={{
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
      poste={{ juridictionId }}
      veilleDesPostesTab={{
        label: formatMessage({ defaultMessage: 'Présidents de TJ et de TPI' }),
        to: paths.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES,
      }}
    />
  );
}

export function CourDeCassationVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const fonction = courDeCassationFonctionOf(useParams().fonction);
  if (!fonction) return <VivierNotFound veilleDesPostesTab={paths.VEILLE_DES_POSTES_COUR_DE_CASSATION} />;

  return (
    <VivierPage
      poste={{ chambre: null, fonction }}
      veilleDesPostesTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courDeCassationFonctionPath(fonction, paths),
      }}
    />
  );
}

export function CourDeCassationPosteProfileVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const { posteProfileId = '', ...params } = useParams();
  const fonction = courDeCassationFonctionOf(params.fonction);
  if (!fonction) return <VivierNotFound veilleDesPostesTab={paths.VEILLE_DES_POSTES_COUR_DE_CASSATION} />;
  // the API answers 400 rather than 404 to an id typed by hand that is not a UUID
  if (!z.uuid().safeParse(posteProfileId).success)
    return <VivierNotFound veilleDesPostesTab={courDeCassationFonctionPath(fonction, paths)} />;

  return (
    <VivierPage
      poste={{ fonction, posteProfileId }}
      veilleDesPostesTab={{
        label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
        to: courDeCassationFonctionPath(fonction, paths),
      }}
    />
  );
}

export function CourDeCassationChambreVivierPage() {
  const { formatMessage } = useIntl();
  const { paths } = useVeilleDesPostesSpace();
  const chambre = courDeCassationChambreOf(useParams().chambre);
  const veilleDesPostesTab = {
    label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
    to: courDeCassationFonctionPath('PRESIDENT_DE_CHAMBRE', paths),
  };
  if (!chambre) return <VivierNotFound veilleDesPostesTab={veilleDesPostesTab.to} />;

  return (
    <VivierPage
      poste={{ chambre, fonction: 'PRESIDENT_DE_CHAMBRE' }}
      veilleDesPostesTab={veilleDesPostesTab}
    />
  );
}
