import { useState } from 'react';
import { useIntl } from 'react-intl';
import { matchPath, Outlet, useLocation } from 'react-router';

import { useVeilleDesPostesBreadcrumbRoot } from '@/features/veille-des-postes/hooks/useVeilleDesPostesBreadcrumbRoot';
import { useVeilleDesPostesSpace } from '@/features/veille-des-postes/hooks/useVeilleDesPostesSpace';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { LinkTab, LinkTabs } from '@/shared/ui/link-tabs';
import {
  useUnfilteredMagistratsCourDeCassationQuery,
  useUnfilteredPremiersPresidentsCourDAppelQuery,
  useUnfilteredPresidentsTribunalJudiciaireQuery,
} from '@queries/veille-des-postes.queries';

import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function VeilleDesPostesPage() {
  const { formatMessage } = useIntl();
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [titleSlot, setTitleSlot] = useState<HTMLSpanElement | null>(null);
  const { paths } = useVeilleDesPostesSpace();
  const breadcrumbRoot = useVeilleDesPostesBreadcrumbRoot();
  const { pathname } = useLocation();
  const premiersPresidentsCourDAppel = useUnfilteredPremiersPresidentsCourDAppelQuery();
  const magistratsCourDeCassation = useUnfilteredMagistratsCourDeCassationQuery();
  const presidentsTribunalJudiciaire = useUnfilteredPresidentsTribunalJudiciaireQuery();

  const tabs = [
    {
      count: premiersPresidentsCourDAppel.data?.totalCount,
      label: formatMessage({ defaultMessage: "Premiers présidents de cour d'appel et président du TSA" }),
      to: paths.VEILLE_DES_POSTES_COURS_D_APPEL,
    },
    {
      count: presidentsTribunalJudiciaire.data?.totalCount,
      label: formatMessage({ defaultMessage: 'Présidents de TJ et de TPI' }),
      to: paths.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES,
    },
    {
      count: magistratsCourDeCassation.data?.totalCount,
      label: formatMessage({ defaultMessage: 'Magistrats du siège de la Cour de cassation' }),
      to: paths.VEILLE_DES_POSTES_COUR_DE_CASSATION,
    },
  ];
  const currentTab = tabs.find((tab) => matchPath({ end: false, path: tab.to }, pathname));

  return (
    <>
      <div className="fr-container">
        <Breadcrumb
          ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane de la veille des postes" })}
          breadcrumb={{
            currentPageLabel: currentTab?.label ?? formatMessage({ defaultMessage: 'Veille des postes' }),
            segments: breadcrumbRoot,
          }}
          className="fr-mt-8v fr-mb-0"
          id="veille-des-postes-breadcrumb"
        />
      </div>
      <PinnedHeader
        bar={(isPinned) => (
          <div className="fr-container flex flex-col gap-y-4">
            <h1 className="fr-h3 fr-mb-0">
              {formatMessage({ defaultMessage: 'Veille des postes' })}
              {isPinned && <span ref={setTitleSlot} />}
            </h1>
            <div className="min-h-10" ref={setFiltersSlot} />
            <LinkTabs ariaLabel={formatMessage({ defaultMessage: 'Types de postes en veille' })}>
              {(isSidePanelOpen ? tabs.filter((tab) => tab === currentTab) : tabs).map((tab) => (
                <LinkTab count={tab.count} key={tab.to} label={tab.label} to={tab.to} />
              ))}
            </LinkTabs>
          </div>
        )}
        barClassName="fr-pt-6v"
        contentClassName="fr-container fr-mt-6v fr-mb-8v"
      >
        <Outlet
          context={
            {
              filtersSlot,
              onSidePanelToggle: setIsSidePanelOpen,
              titleSlot,
            } satisfies VeilleDesPostesOutletContext
          }
        />
      </PinnedHeader>
    </>
  );
}
