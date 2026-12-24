import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type {
  FoundPositionCommentDto,
  FoundPositionVacancyDto,
  ListedCourtOfCassationHoldersDto,
} from '@api/types';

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

  function holders(items: ListedCourtOfCassationHoldersDto['items'] = []) {
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationHolders').mockResolvedValue({
      data: {
        alerts: [],
        currentPageIndex: 1,
        deadlines: [],
        items,
        positions: [
          {
            count: 1,
            id: 'FIRST_PRESIDENT',
            label: 'Premier président',
            pools: [{ applicationCount: 3, chamber: null, profiledPost: null }],
          },
          {
            count: 6,
            id: 'CHAMBER_PRESIDENT',
            label: 'Présidents de chambre',
            pools: [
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
            pools: [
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

  it('leads to the pool of the position of its tab with its count', async () => {
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByText('12 candidatures en cours')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Conseillers/ })).toHaveClass('bg-(--background-alt-grey)!');
    expect(screen.getByRole('link', { name: /^Voir la liste/ })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier',
    );
  });

  it('leads to the pool of each chamber from the tab of the chamber presidents', async () => {
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre');

    const link = await screen.findByRole('link', { name: /^Chambre sociale/ });
    expect(link).toHaveTextContent('Chambre sociale (2 candidatures)');
    expect(link).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-sociale/vivier',
    );
  });

  it('leads to the pool of each profiled post from the tab of its position', async () => {
    holders();
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^chef du service/ })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f/vivier',
    );
  });

  it('keeps a member in their space from a position to its pool', async () => {
    holders();
    renderTab('/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/conseillers');

    expect(await screen.findByRole('link', { name: /^Présidents de chambre/ })).toHaveAttribute(
      'href',
      '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/presidents-de-chambre',
    );
    expect(screen.getByRole('link', { name: /^Voir la liste/ })).toHaveAttribute(
      'href',
      '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/conseillers/vivier',
    );
  });

  it('highlights only the magistrat opened among those who share their position', async () => {
    vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockReturnValue(new Promise(() => {}) as never);
    vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockReturnValue(new Promise(() => {}) as never);
    holders(
      ['CARON Hélène', 'PETIT Paul'].map((name) => ({
        alerts: [],
        installationDate: null,
        magistrat: { commentPreview: null, id: name, name, positionId: 7, title: 'Conseiller' },
        service: { id: 'ORDINARY', label: 'Service ordinaire' },
        status: { detail: null, hint: null, id: 'OCCUPIED', label: 'Occupé', reason: null },
      })),
    );
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');

    fireEvent.click((await screen.findAllByRole('button', { name: /Modifier le statut/ }))[1]!);

    expect(await screen.findByRole('heading', { name: 'PETIT Paul' })).toBeInTheDocument();
    expect(
      ['CARON Hélène', 'PETIT Paul'].map((name) =>
        screen
          .getByRole('link', { name })
          .closest('[role="row"], tr')!
          .classList.contains('bg-(--background-alt-blue-france)'),
      ),
    ).toEqual([false, true]);
  });

  it('closes the panel once the vacancy of a former holder is withdrawn, even with a comment being typed', async () => {
    const user = userEvent.setup();
    const status = {
      detail: 'Depuis le 05/01/2026',
      hint: null,
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'RETIREMENT', label: 'Retraite' },
    } as const;
    vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockResolvedValue({
      data: { comment: null, lastChange: null, maxLength: 50_000 } satisfies FoundPositionCommentDto,
    } as never);
    vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockResolvedValue({
      data: {
        alerts: [],
        detailMaxLength: 300,
        reasons: [{ detailRequired: false, id: 'RETIREMENT', label: 'Retraite' }],
        startDateRange: { max: '2100-12-31', min: '2000-01-01' },
        status,
        vacancy: {
          attachments: [],
          reason: status.reason,
          reasonDetail: null,
          startDate: { day: 5, month: 1, year: 2026 },
          updatedAt: '2026-01-05T09:00:00.000Z',
          updatedBy: null,
        },
        withdrawalEffect: 'HOLDER_REMOVED',
      } satisfies FoundPositionVacancyDto,
    } as never);
    vi.spyOn($api.veilleDesPostes, 'withdrawPositionVacancy').mockImplementation((async () =>
      holders()) as never);
    holders([
      {
        alerts: [],
        installationDate: null,
        magistrat: {
          commentPreview: null,
          id: 'former',
          name: 'CARON Hélène',
          positionId: 7,
          title: 'Conseillère',
        },
        service: { id: 'ORDINARY', label: 'Service ordinaire' },
        status,
      },
    ]);
    renderTab('/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers');
    await user.click(await screen.findByRole('button', { name: /Modifier le statut/ }));
    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Pot de départ');

    await user.click(screen.getByRole('button', { name: 'Réinitialiser le statut' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Réinitialiser le statut ?' });
    await user.click(within(confirmation).getByRole('button', { name: 'Réinitialiser le statut' }));

    expect(await screen.findByText('Le statut a été réinitialisé')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('CARON Hélène')).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog', { name: 'CARON Hélène' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('link', { name: /^Conseillers/ })).toHaveFocus());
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
