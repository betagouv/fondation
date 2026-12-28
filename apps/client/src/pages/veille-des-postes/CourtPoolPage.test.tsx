import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { Component, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { failureWith } from '@/test-utils/http-failure';
import { saveBlob } from '@/utils/file.utils';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundApplicationDto, ListedPoolApplicationsDto } from '@api/types';

import {
  CourtOfAppealPoolPage,
  CourtOfCassationChamberPoolPage,
  CourtOfCassationPoolPage,
  CourtOfCassationProfiledPostPoolPage,
} from './CourtPoolPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: errorToast }) }));
vi.mock('@/utils/file.utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/file.utils')>()),
  saveBlob: vi.fn(),
}));

const CALL: FoundApplicationDto['call'] = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'call-1',
  label: 'Appel à candidatures général',
  publishedOn: { day: 1, month: 12, year: 2026 },
};

const COUNSELLOR = { label: 'Conseiller' };

const GAUTHIER: ListedPoolApplicationsDto['items'][number] = {
  call: CALL,
  id: 'application-1',
  magistrat: {
    currentPosition: {
      function: { id: 'PP', label: 'Premier président' },
      jurisdiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
    },
    grade: 'HH',
    id: 'magistrat-1',
    lolfiId: '12345',
    name: 'GAUTHIER Isabelle (ép. ROBERT)',
  },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  submittedOn: { day: 2, month: 12, year: 2026 },
};

function pool(items: ListedPoolApplicationsDto['items'], applicationCount = items.length) {
  return vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplications').mockResolvedValue({
    data: {
      applicationCount,
      currentPageIndex: 1,
      items,
      magistratStatuses: [
        { count: 2, magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' } },
        { count: 1, magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' } },
      ],
      post: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
      totalCount: items.length,
    } satisfies ListedPoolApplicationsDto,
  } as never);
}

function exported() {
  return {
    data: new Blob(['PK']),
    response: new Response(null, {
      headers: {
        'content-disposition':
          'attachment; filename="candidatures-en-cours-cour-d-appel-de-reims-2026-12-28.xlsx"',
      },
    }),
  } as never;
}

/** what the error page of the router shows */
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <p>Erreur</p> : this.props.children;
  }
}

function CallPage() {
  const { onBackLinkClick } = useBackThroughHistory();

  return (
    <Link onClick={onBackLinkClick} to={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING}>
      Retour
    </Link>
  );
}

function renderPage(
  searchParams = '',
  entry = '/secretariat-general/csm/veille-des-postes/cours-d-appel/CA%20%20REIMS/vivier',
  otherPool?: string,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
          <MemoryRouter initialEntries={[entry]}>
            {otherPool && <Link to={otherPool}>Autre vivier</Link>}
            <ErrorBoundary>
              <Routes>
                <Route
                  element={<CourtOfAppealPoolPage />}
                  path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_APPEAL_POOL}
                />
                <Route
                  element={<CourtOfAppealPoolPage />}
                  path={ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES_COURT_OF_APPEAL_POOL}
                />
                <Route
                  element={<CourtOfCassationPoolPage />}
                  path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POOL}
                />
                <Route
                  element={<CourtOfCassationChamberPoolPage />}
                  path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_CHAMBER_POOL}
                />
                <Route
                  element={<CourtOfCassationProfiledPostPoolPage />}
                  path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_PROFILED_POST_POOL}
                />
                <Route element={<CallPage />} path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS} />
              </Routes>
            </ErrorBoundary>
          </MemoryRouter>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CourtPoolPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the pool of the court with the current position of each magistrat and the call they answer', async () => {
    const list = pool(
      [
        GAUTHIER,
        {
          ...GAUTHIER,
          call: {
            deadline: null,
            id: 'call-0',
            label: 'Appel à candidatures spécifique',
            publishedOn: { day: 27, month: 11, year: 2026 },
          },
          id: 'application-0',
          magistrat: { ...GAUTHIER.magistrat, currentPosition: null, grade: null },
        },
      ],
      1,
    );
    renderPage();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: "Candidatures en cours - Cour d'appel de Reims(2)",
      }),
    ).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole('link', { name: 'Appel à candidatures général' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/appels-a-candidature/call-1',
    );
    expect(within(rows[0]!).getByText('Du 01/12/2026 au 15/01/2027')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Publié le 27/11/2026')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('HH').parentElement).toHaveTextContent(
      /^HH - Premier président Cour d'appel de Lyon$/,
    );
    expect(within(rows[0]!).queryByText(/CA LYON/)).not.toBeInTheDocument();
    expect(within(rows[1]!).getByText('-')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /^Voir la candidature/ }).map((button) => button.ariaLabel),
    ).toEqual([
      'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT), Appel à candidatures général publié le 01/12/2026',
      'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT), Appel à candidatures spécifique publié le 27/11/2026',
    ]);
    expect(list).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ path: { courtId: 'CA  REIMS' } }));
  });

  it('names a court without label by its code', async () => {
    pool([
      {
        ...GAUTHIER,
        magistrat: {
          ...GAUTHIER.magistrat,
          currentPosition: {
            ...GAUTHIER.magistrat.currentPosition!,
            jurisdiction: { id: 'CA  LYON', label: null },
          },
        },
      },
    ]);
    renderPage();

    const [row] = within(await screen.findByRole('table'))
      .getAllByRole('row')
      .slice(1);
    expect(within(row!).getByText('HH').parentElement).toHaveTextContent(/^HH - Premier président CA LYON$/);
  });

  it('lists the pool of a position of the Cour de cassation', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications').mockResolvedValue({
      data: {
        applicationCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        post: { id: 'COUNSELLOR', label: 'Conseillers de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedPoolApplicationsDto,
    } as never);
    renderPage('', '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Candidatures en cours - Conseillers de la Cour de cassation(1)',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers',
    );
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        path: { position: 'COUNSELLOR' },
        query: expect.objectContaining({ chamber: undefined }),
      }),
    );
  });

  it('lists the pool of a chamber of the Cour de cassation', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications').mockResolvedValue({
      data: {
        applicationCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        post: { id: 'SOCIAL', label: 'Président de la chambre sociale de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedPoolApplicationsDto,
    } as never);
    renderPage(
      '',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-sociale/vivier',
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Candidatures en cours - Président de la chambre sociale de la Cour de cassation(1)',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre',
    );
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        path: { position: 'CHAMBER_PRESIDENT' },
        query: expect.objectContaining({ chamber: 'SOCIAL' }),
      }),
    );
  });

  it('lists the pool of a profiled post of the Cour de cassation', async () => {
    const profiledPostId = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';
    const label =
      'Conseiller (profilé) de la Cour de cassation - chef du service des relations internationales';
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications').mockResolvedValue({
      data: {
        applicationCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        post: { id: profiledPostId, label },
        totalCount: 1,
      } satisfies ListedPoolApplicationsDto,
    } as never);
    renderPage(
      '',
      `/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/${profiledPostId}/vivier`,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: `Candidatures en cours - ${label}(1)` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers',
    );
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        path: { position: 'COUNSELLOR' },
        query: expect.objectContaining({ profiledPostId }),
      }),
    );
  });

  it('says a profiled post named by an address typed by hand has no pool', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications');
    renderPage(
      '',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/abc/vivier',
    );

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('names in the panel the post an application of the Cour de cassation targets', async () => {
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications').mockResolvedValue({
      data: {
        applicationCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        post: { id: 'COUNSELLOR', label: 'Conseillers de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedPoolApplicationsDto,
    } as never);
    vi.spyOn($api.callsForApplications, 'findApplication').mockResolvedValue({
      data: { ...application(), targetPosition: COUNSELLOR },
    } as never);
    renderPage('', '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier');

    await userEvent.click(await screen.findByRole('button', { name: /GAUTHIER Isabelle/ }));

    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(within(panel).getByRole('region', { name: 'Appel à candidatures' })).toHaveTextContent(
      `Poste visé : ${COUNSELLOR.label}`,
    );
  });

  it('says an unknown position of the Cour de cassation has no pool', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications');
    renderPage('', '/secretariat-general/csm/veille-des-postes/cour-de-cassation/greffiers/vivier');

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('says an unknown chamber of the Cour de cassation has no pool', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications');
    renderPage(
      '',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-du-conseil/vivier',
    );

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('asks the pool under the filters and the search of the address, unknown values left out', async () => {
    const list = pool([], 2);
    renderPage('?filters=magistratStatus:["UNVERIFIED","UNKNOWN"]&q=gauthier');

    expect(
      await screen.findByText('Aucune candidature ne correspond aux filtres fournis'),
    ).toBeInTheDocument();
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        query: expect.objectContaining({
          magistratStatuses: ['UNVERIFIED'],
          search: 'gauthier',
        }),
      }),
    );
  });

  it('lists the latest deposits first, then asks the API to sort by the magistrat picked', async () => {
    const list = pool([GAUTHIER]);
    renderPage();
    const user = userEvent.setup();

    expect(await screen.findByRole('button', { name: 'Date de candidature' })).toBeInTheDocument();
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: expect.objectContaining({ sortBy: 'submittedOn', sortDesc: 'true' }),
      }),
    );
    expect(screen.queryByRole('button', { name: 'Identifiant' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Appel à candidatures' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Magistrat' }));

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          query: expect.objectContaining({ sortBy: 'magistrat', sortDesc: undefined }),
        }),
      ),
    );
  });

  it('leaves out the filters and the export of a court with no application in progress', async () => {
    pool([]);
    renderPage();

    expect(await screen.findByText('Aucune candidature en cours pour ce poste')).toBeInTheDocument();
    expect(screen.queryByText('Filtrer par')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exporter le fichier Excel' })).not.toBeInTheDocument();
  });

  it('opens an application of the pool with its call', async () => {
    pool([GAUTHIER]);
    const find = vi
      .spyOn($api.callsForApplications, 'findApplication')
      .mockResolvedValue({ data: application() } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /GAUTHIER Isabelle/ }));

    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(
      within(within(panel).getByRole('region', { name: 'Appel à candidatures' })).getByRole('link', {
        name: 'Appel à candidatures général',
      }),
    ).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { applicationId: 'application-1', callId: 'call-1' } }),
    );
    const headers = within(screen.getByRole('table')).getAllByRole('columnheader');
    expect(headers).toHaveLength(3);
    expect(headers.map((header) => header.textContent).join()).not.toMatch(/Poste actuel|Appel|Actions/);
    expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveClass(
      'bg-(--background-alt-blue-france)',
    );
  });

  it('leaves the focus to the search clicked beside the panel', async () => {
    pool([GAUTHIER]);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Voir la candidature/ }));
    await screen.findByRole('dialog');

    const search = screen.getByPlaceholderText('Rechercher un magistrat');
    await user.click(search);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(search).toHaveFocus();
  });

  it('moves from an application to the next one and back', async () => {
    const martin = {
      ...GAUTHIER,
      id: 'application-2',
      magistrat: { ...GAUTHIER.magistrat, name: 'MARTIN Paul' },
    };
    const list = pool([GAUTHIER]);
    list.mockImplementation(
      async (options) =>
        ({
          data: {
            applicationCount: 2,
            currentPageIndex: options.query?.page ?? 1,
            items: options.query?.page === 2 ? [martin] : [GAUTHIER],
            magistratStatuses: [],
            nextPageIndex: options.query?.page === 2 ? undefined : 2,
            post: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
            totalCount: 2,
          } satisfies ListedPoolApplicationsDto,
        }) as never,
    );
    vi.spyOn($api.callsForApplications, 'findApplication').mockImplementation(
      async (options) =>
        ({
          data: {
            ...application(),
            magistrat: {
              name:
                options.path.applicationId === martin.id ? 'MARTIN Paul' : 'GAUTHIER Isabelle (ép. ROBERT)',
            },
          },
        }) as never,
    );
    renderPage();
    const user = userEvent.setup();

    await screen.findByRole('button', { name: /MARTIN Paul/ });
    await user.click(screen.getByRole('button', { name: /GAUTHIER Isabelle/ }));
    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(within(panel).getByRole('button', { name: 'Précédent' })).toBeDisabled();

    await user.click(within(panel).getByRole('button', { name: 'Suivant' }));

    expect(await screen.findByRole('dialog', { name: 'MARTIN Paul' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Suivant' })).toBeDisabled();

    await user.click(within(panel).getByRole('button', { name: 'Précédent' }));

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Suivant' }));
    await screen.findByRole('dialog', { name: 'MARTIN Paul' });
    await user.click(within(panel).getByRole('button', { name: 'Fermer' }));

    await waitFor(() => expect(screen.getByRole('button', { name: /MARTIN Paul/ })).toHaveFocus());
  });

  it('comes back to the pool from the call of an application', async () => {
    pool([GAUTHIER]);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Appel à candidatures général' }));
    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /Candidatures en cours - Cour d'appel de Reims/ }),
    ).toBeInTheDocument();
  });

  it('exports the pool at once in the sort in progress when the table has no filter', async () => {
    pool([GAUTHIER]);
    const download = vi
      .spyOn($api.veilleDesPostes, 'listCourtPoolApplicationsAsExcel')
      .mockResolvedValue(exported());
    renderPage('?sortBy=magistrat&desc=false');

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));

    await waitFor(() =>
      expect(saveBlob).toHaveBeenLastCalledWith(
        expect.any(Blob),
        'candidatures-en-cours-cour-d-appel-de-reims-2026-12-28.xlsx',
      ),
    );
    expect(download).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        path: { courtId: 'CA  REIMS' },
        query: { magistratStatuses: [], search: undefined, sortBy: 'magistrat', sortDesc: undefined },
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each(['?filters=magistratStatus:["UNVERIFIED"]', '?q=gauthier'])(
    'asks whether to keep the filters of %s and exports every line by default',
    async (searchParams) => {
      pool([GAUTHIER], 2);
      const download = vi
        .spyOn($api.veilleDesPostes, 'listCourtPoolApplicationsAsExcel')
        .mockResolvedValue(exported());
      renderPage(searchParams);

      await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));
      expect(download).not.toHaveBeenCalled();
      expect(await screen.findByRole('radio', { name: 'Toutes les lignes' })).toBeChecked();
      await userEvent.click(screen.getByRole('button', { name: 'Exporter' }));

      await waitFor(() =>
        expect(download).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ query: {} })),
      );
    },
  );

  it('exports the lines of the filters and the sort in progress of a chamber', async () => {
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications').mockResolvedValue({
      data: {
        applicationCount: 2,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        post: { id: 'SOCIAL', label: 'Président de la chambre sociale de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedPoolApplicationsDto,
    } as never);
    const download = vi
      .spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplicationsAsExcel')
      .mockResolvedValue(exported());
    renderPage(
      '?filters=magistratStatus:["VERIFIED"]&q=gauthier&sortBy=magistrat&desc=true',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-sociale/vivier',
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(
      await screen.findByRole('radio', { name: 'Prendre en compte les filtres et tris en cours' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Exporter' }));

    await waitFor(() =>
      expect(download).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          path: { position: 'CHAMBER_PRESIDENT' },
          query: {
            chamber: 'SOCIAL',
            magistratStatuses: ['VERIFIED'],
            search: 'gauthier',
            sortBy: 'magistrat',
            sortDesc: 'true',
          },
        }),
      ),
    );
  });

  it('gives no file when the modal closes before the end of the export', async () => {
    pool([GAUTHIER], 2);
    vi.mocked(saveBlob).mockClear();
    const { promise, resolve } = Promise.withResolvers<never>();
    vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplicationsAsExcel').mockReturnValue(promise);
    renderPage('?q=gauthier');

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Exporter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await act(async () => resolve(exported()));

    expect(saveBlob).not.toHaveBeenCalled();
  });

  it('tells a failed export in a toast without a filter', async () => {
    pool([GAUTHIER]);
    vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplicationsAsExcel').mockRejectedValue(new Error('500'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));

    await waitFor(() =>
      expect(errorToast).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: "L'export n'a pas pu être téléchargé" }),
      ),
    );
  });

  it('tells a failed export in the modal until another choice', async () => {
    pool([GAUTHIER], 2);
    vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplicationsAsExcel').mockRejectedValue(failureWith(404));
    renderPage('?q=gauthier');

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Exporter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "L'export n'a pas pu être téléchargé. Ce que vous exportez n'existe plus. Rechargez la page.",
    );
    await userEvent.click(
      screen.getByRole('radio', { name: 'Prendre en compte les filtres et tris en cours' }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('leaves an error other than a missing court to the error page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplications').mockRejectedValue(new Error('500'));
    renderPage();

    expect(await screen.findByText('Erreur')).toBeInTheDocument();
  });

  it('keeps the pool page and says in the table that a search failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const list = pool([GAUTHIER]);
    renderPage();
    await screen.findByRole('button', { name: /^Voir la candidature/ });
    list.mockRejectedValue(new Error('504'));

    await userEvent.type(screen.getByPlaceholderText('Rechercher un magistrat'), 'Dupont');

    expect(await screen.findByText("La liste n'a pas pu être chargée.")).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: /Candidatures en cours - Cour d'appel de Reims/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Erreur')).not.toBeInTheDocument();
  });

  it('never shows the pool of a chamber while another loads or fails', async () => {
    let failOtherPool: () => void = () => {};
    vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationPoolApplications')
      .mockResolvedValueOnce({
        data: {
          applicationCount: 1,
          currentPageIndex: 1,
          items: [GAUTHIER],
          magistratStatuses: [],
          post: { id: 'SOCIAL', label: 'Président de la chambre sociale de la Cour de cassation' },
          totalCount: 1,
        } satisfies ListedPoolApplicationsDto,
      } as never)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            failOtherPool = resolve;
          }).then(() => httpAssert(new Response(null, { status: 404 }))) as never,
      );
    const chamberPool = '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre';
    renderPage('', `${chamberPool}/chambre-sociale/vivier`, `${chamberPool}/chambre-criminelle/vivier`);
    await screen.findByRole('link', { name: GAUTHIER.magistrat.name });

    await userEvent.click(screen.getByRole('link', { name: 'Autre vivier' }));

    expect(await screen.findByText('Chargement...')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: GAUTHIER.magistrat.name })).not.toBeInTheDocument();
    failOtherPool();
    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
  });

  it('keeps a member in their space without leading to the call nor opening the application nor exporting the pool', async () => {
    pool([GAUTHIER]);
    renderPage(
      '',
      '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel/CA%20%20REIMS/vivier',
    );

    expect(await screen.findByRole('link', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toHaveAttribute(
      'href',
      '/magistrats/magistrat-1',
    );
    expect(screen.getByText('Appel à candidatures général')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Appel à candidatures général' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exporter le fichier Excel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Voir la candidature/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute(
      'href',
      ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES_COURTS_OF_APPEAL,
    );
    expect(screen.getByRole('link', { name: 'CSM' })).toHaveAttribute('href', '/transparences?pouvoir=csm');
  });

  it('says the court has no pool', async () => {
    vi.spyOn($api.veilleDesPostes, 'listCourtPoolApplications').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Veille des postes' })).toHaveAttribute(
      'href',
      ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURTS_OF_APPEAL,
    );
  });
});

function application(): FoundApplicationDto {
  return {
    attachment: null,
    call: CALL,
    closedOn: null,
    comment: null,
    contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
    magistrat: {
      currentPosition: GAUTHIER.magistrat.currentPosition,
      grade: GAUTHIER.magistrat.grade,
      name: GAUTHIER.magistrat.name,
    },
    magistratStatus: GAUTHIER.magistratStatus,
    modifiedOn: null,
    priorProfession: null,
    relatedMagistrats: [],
    spouse: null,
    status: { id: 'ACTIVE', label: 'Candidature active' },
    submittedOn: GAUTHIER.submittedOn,
    targetPosition: null,
    withdrawnOn: null,
  };
}
