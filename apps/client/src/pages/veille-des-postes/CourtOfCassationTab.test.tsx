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
                  <Route element={<VeilleHeader />} path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES}>
                    <Route
                      element={<CourtOfCassationTab />}
                      path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POSITION}
                    />
                  </Route>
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
  afterEach(() => vi.restoreAllMocks());

  it('leads to the pool of the position of its tab with its count', async () => {
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationHolders').mockResolvedValue({
      data: {
        alerts: [],
        currentPageIndex: 1,
        deadlines: [],
        items: [],
        positions: [
          { applicationCount: 3, count: 1, id: 'FIRST_PRESIDENT', label: 'Premier président' },
          { applicationCount: 12, count: 28, id: 'COUNSELLOR', label: 'Conseillers' },
        ],
        statuses: [],
        totalCount: 0,
      } satisfies ListedCourtOfCassationHoldersDto,
    } as never);
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: 'Candidatures en cours (12)' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier',
    );
  });
});
