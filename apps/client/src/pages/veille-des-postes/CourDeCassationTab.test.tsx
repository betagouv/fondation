import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { Outlet, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { ListedMagistratsCourDeCassationDto } from '@api/types';

import { CourDeCassationTab } from './CourDeCassationTab';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function VeilleDesPostesHeader() {
  return (
    <Outlet
      context={
        {
          filtersSlot: null,
          onSidePanelToggle: () => {},
          titleSlot: null,
        } satisfies VeilleDesPostesOutletContext
      }
    />
  );
}

function renderTab(path: string) {
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NuqsTestingAdapter>
          <ToastProvider>
            <ConfirmModalProvider>
              <DataMemoryRouter initialEntries={[path]}>
                <Routes>
                  {[ROUTE_PATHS.SG.CSM, ROUTE_PATHS.TRANSPARENCES.CSM].map((paths) => (
                    <Route
                      element={<VeilleDesPostesHeader />}
                      key={paths.VEILLE_DES_POSTES}
                      path={paths.VEILLE_DES_POSTES}
                    >
                      <Route
                        element={<CourDeCassationTab />}
                        path={paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION}
                      />
                    </Route>
                  ))}
                </Routes>
              </DataMemoryRouter>
            </ConfirmModalProvider>
          </ToastProvider>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CourDeCassationTab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function magistrats() {
    vi.spyOn($api.veilleDesPostes, 'listMagistratsCourDeCassation').mockResolvedValue({
      data: {
        alerts: [],
        currentPageIndex: 1,
        deadlines: [],
        fonctions: [
          {
            count: 1,
            id: 'PREMIER_PRESIDENT',
            label: 'Premier président',
            viviers: [{ candidatureCount: 3, chambre: null, posteProfile: null }],
          },
          {
            count: 6,
            id: 'PRESIDENT_DE_CHAMBRE',
            label: 'Présidents de chambre',
            viviers: [
              {
                candidatureCount: 0,
                chambre: { id: 'PREMIERE_CIVILE', label: 'Première chambre civile' },
                posteProfile: null,
              },
              {
                candidatureCount: 2,
                chambre: { id: 'SOCIALE', label: 'Chambre sociale' },
                posteProfile: null,
              },
            ],
          },
          {
            count: 28,
            id: 'CONSEILLER',
            label: 'Conseillers',
            viviers: [
              { candidatureCount: 12, chambre: null, posteProfile: null },
              {
                candidatureCount: 3,
                chambre: null,
                posteProfile: {
                  id: '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f',
                  precision: 'chef du service des relations internationales',
                },
              },
            ],
          },
        ],
        items: [],
        statuses: [],
        totalCount: 0,
      } satisfies ListedMagistratsCourDeCassationDto,
    } as never);
  }

  it('leads to the vivier of the fonction of its tab with its count', async () => {
    magistrats();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^Conseillers/ })).toHaveClass(
      'bg-(--background-alt-grey)!',
    );
    expect(
      screen.getByRole('link', { name: '12 candidatures en cours pour les postes non profilés' }),
    ).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier',
    );
  });

  it('leads to the vivier of each chambre from the tab of the présidents de chambre', async () => {
    magistrats();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre');

    const link = await screen.findByRole('link', { name: /pour la chambre sociale$/ });
    expect(link).toHaveTextContent('2 candidatures en cours');
    expect(link).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-sociale/vivier',
    );
  });

  it('leads to the vivier of each profiled poste from the tab of its fonction', async () => {
    magistrats();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(
      await screen.findByRole('link', { name: /pour le poste profilé chef du service/ }),
    ).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f/vivier',
    );
  });

  it('keeps a membre in their space from a fonction to its vivier', async () => {
    magistrats();
    renderTab('/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^Présidents de chambre/ })).toHaveAttribute(
      'href',
      '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/presidents-de-chambre',
    );
    expect(
      screen.getByRole('link', { name: '12 candidatures en cours pour les postes non profilés' }),
    ).toHaveAttribute(
      'href',
      '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/conseillers/vivier',
    );
  });

  it('keeps the tab merged into the header of the table while the appels à candidatures are not in production', async () => {
    vi.stubEnv('VITE_DEPLOY_ENV', 'production');
    magistrats();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^Conseillers/ })).toHaveClass(
      'bg-(--background-contrast-grey)!',
    );
    expect(screen.queryByText(/candidature/i)).not.toBeInTheDocument();
  });
});
