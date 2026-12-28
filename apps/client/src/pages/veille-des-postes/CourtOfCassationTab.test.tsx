import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { ListedCourtOfCassationHoldersDto } from '@api/types';

import { CourtOfCassationTab } from './CourtOfCassationTab';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function VeilleHeader() {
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
              <MemoryRouter initialEntries={[path]}>
                <Routes>
                  {[ROUTE_PATHS.SG.CSM, ROUTE_PATHS.TRANSPARENCES.CSM].map((paths) => (
                    <Route
                      element={<VeilleHeader />}
                      key={paths.VEILLE_DES_POSTES}
                      path={paths.VEILLE_DES_POSTES}
                    >
                      <Route
                        element={<CourtOfCassationTab />}
                        path={paths.VEILLE_DES_POSTES_COURT_OF_CASSATION_POSITION}
                      />
                    </Route>
                  ))}
                </Routes>
              </MemoryRouter>
            </ConfirmModalProvider>
          </ToastProvider>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CourtOfCassationTab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function holders() {
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationHolders').mockResolvedValue({
      data: {
        alerts: [],
        currentPageIndex: 1,
        deadlines: [],
        items: [],
        positions: [
          {
            count: 1,
            id: 'FIRST_PRESIDENT',
            label: 'Premier président',
            viviers: [{ applicationCount: 3, chamber: null, profiledPost: null }],
          },
          {
            count: 6,
            id: 'CHAMBER_PRESIDENT',
            label: 'Présidents de chambre',
            viviers: [
              {
                applicationCount: 0,
                chamber: { id: 'FIRST_CIVIL', label: 'Première chambre civile' },
                profiledPost: null,
              },
              {
                applicationCount: 2,
                chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
                profiledPost: null,
              },
            ],
          },
          {
            count: 28,
            id: 'COUNSELLOR',
            label: 'Conseillers',
            viviers: [
              { applicationCount: 12, chamber: null, profiledPost: null },
              {
                applicationCount: 3,
                chamber: null,
                profiledPost: {
                  id: '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f',
                  precision: 'chef du service des relations internationales',
                },
              },
            ],
          },
        ],
        statuses: [],
        totalCount: 0,
      } satisfies ListedCourtOfCassationHoldersDto,
    } as never);
  }

  it('leads to the vivier of the position of its tab with its count', async () => {
    holders();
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

  it('leads to the vivier of each chamber from the tab of the chamber presidents', async () => {
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre');

    const link = await screen.findByRole('link', { name: /pour la chambre sociale$/ });
    expect(link).toHaveTextContent('2 candidatures en cours');
    expect(link).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-sociale/vivier',
    );
  });

  it('leads to the vivier of each profiled post from the tab of its position', async () => {
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(
      await screen.findByRole('link', { name: /pour le poste profilé chef du service/ }),
    ).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f/vivier',
    );
  });

  it('keeps a member in their space from a position to its vivier', async () => {
    holders();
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

  it('keeps the tab merged into the header of the table while the calls for applications are not in production', async () => {
    vi.stubEnv('VITE_DEPLOY_ENV', 'production');
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^Conseillers/ })).toHaveClass(
      'bg-(--background-contrast-grey)!',
    );
    expect(screen.queryByText(/candidature/i)).not.toBeInTheDocument();
  });
});
