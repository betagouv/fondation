import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { Component, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { Link, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { failureWith } from '@/test-utils/http-failure';
import { saveBlob } from '@/utils/file.utils';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundCandidatureDto, ListedVivierDto } from '@api/types';

import {
  CourDAppelVivierPage,
  CourDeCassationChambreVivierPage,
  CourDeCassationPosteProfileVivierPage,
  CourDeCassationVivierPage,
} from './VivierPage';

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

const APPEL: FoundCandidatureDto['appel'] = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'appel-1',
  label: 'Appel à candidatures général',
  publishedOn: { day: 1, month: 12, year: 2026 },
};

const CONSEILLER = { label: 'Conseiller' };

const GAUTHIER: ListedVivierDto['items'][number] = {
  appel: APPEL,
  comment: null,
  id: 'candidature-1',
  magistrat: {
    currentPoste: {
      fonction: { id: 'PP', label: 'Premier président' },
      juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
    },
    grade: 'HH',
    id: 'magistrat-1',
    lolfiId: '12345',
    name: 'GAUTHIER Isabelle (ép. ROBERT)',
  },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  sgComment: { comment: null },
  submittedOn: { day: 2, month: 12, year: 2026 },
};

function vivier(items: ListedVivierDto['items'], candidatureCount = items.length) {
  return vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridiction').mockResolvedValue({
    data: {
      candidatureCount,
      currentPageIndex: 1,
      items,
      magistratStatuses: [
        { count: 2, magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' } },
        { count: 1, magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' } },
      ],
      poste: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
      totalCount: items.length,
    } satisfies ListedVivierDto,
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

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <p>Erreur</p> : this.props.children;
  }
}

function AppelPage() {
  const { onBackLinkClick } = useBackThroughHistory();

  return (
    <Link onClick={onBackLinkClick} to={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING}>
      Retour
    </Link>
  );
}

function renderPage(
  searchParams = '',
  entry = '/secretariat-general/csm/veille-des-postes/cours-d-appel/CA%20%20REIMS/vivier',
  otherVivier?: string,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
          <DataMemoryRouter initialEntries={[entry]}>
            <ConfirmModalProvider>
              {otherVivier && <Link to={otherVivier}>Autre vivier</Link>}
              <ErrorBoundary>
                <Routes>
                  <Route
                    element={<CourDAppelVivierPage />}
                    path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER}
                  />
                  <Route
                    element={<CourDAppelVivierPage />}
                    path={ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER}
                  />
                  <Route
                    element={<CourDeCassationVivierPage />}
                    path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER}
                  />
                  <Route
                    element={<CourDeCassationChambreVivierPage />}
                    path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBRE_VIVIER}
                  />
                  <Route
                    element={<CourDeCassationPosteProfileVivierPage />}
                    path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER}
                  />
                  <Route element={<AppelPage />} path={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS} />
                </Routes>
              </ErrorBoundary>
            </ConfirmModalProvider>
          </DataMemoryRouter>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('VivierPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the vivier of the juridiction with the current fonction of each magistrat and the appel they answer', async () => {
    const list = vivier(
      [
        GAUTHIER,
        {
          ...GAUTHIER,
          appel: {
            deadline: null,
            id: 'appel-0',
            label: 'Appel à candidatures spécifique',
            publishedOn: { day: 27, month: 11, year: 2026 },
          },
          id: 'candidature-0',
          magistrat: { ...GAUTHIER.magistrat, currentPoste: null, grade: null },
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
      '/secretariat-general/csm/appels-a-candidature/appel-1',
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
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { juridictionId: 'CA  REIMS' } }),
    );
  });

  it('names a juridiction without label by its code', async () => {
    vivier([
      {
        ...GAUTHIER,
        magistrat: {
          ...GAUTHIER.magistrat,
          currentPoste: {
            ...GAUTHIER.magistrat.currentPoste!,
            juridiction: { id: 'CA  LYON', label: null },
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

  it('lists the vivier of a fonction of the Cour de cassation', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation').mockResolvedValue({
      data: {
        candidatureCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        poste: { id: 'CONSEILLER', label: 'Conseillers de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedVivierDto,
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
        path: { fonction: 'CONSEILLER' },
        query: expect.objectContaining({ chambre: undefined }),
      }),
    );
  });

  it('lists the vivier of a chambre of the Cour de cassation', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation').mockResolvedValue({
      data: {
        candidatureCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        poste: { id: 'SOCIALE', label: 'Président de la chambre sociale de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedVivierDto,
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
        path: { fonction: 'PRESIDENT_DE_CHAMBRE' },
        query: expect.objectContaining({ chambre: 'SOCIALE' }),
      }),
    );
  });

  it('lists the vivier of a profiled poste of the Cour de cassation', async () => {
    const posteProfileId = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';
    const label =
      'Conseiller (profilé) de la Cour de cassation - chef du service des relations internationales';
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation').mockResolvedValue({
      data: {
        candidatureCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        poste: { id: posteProfileId, label },
        totalCount: 1,
      } satisfies ListedVivierDto,
    } as never);
    renderPage(
      '',
      `/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/${posteProfileId}/vivier`,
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
        path: { fonction: 'CONSEILLER' },
        query: expect.objectContaining({ posteProfileId }),
      }),
    );
  });

  it('says a profiled poste named by an address typed by hand has no vivier', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation');
    renderPage(
      '',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/postes-profiles/abc/vivier',
    );

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('names in the panel the poste a candidature of the Cour de cassation targets', async () => {
    vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation').mockResolvedValue({
      data: {
        candidatureCount: 1,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        poste: { id: 'CONSEILLER', label: 'Conseillers de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedVivierDto,
    } as never);
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockResolvedValue({
      data: { ...candidature(), targetPoste: CONSEILLER },
    } as never);
    renderPage('', '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier');

    await userEvent.click(await screen.findByRole('button', { name: /GAUTHIER Isabelle/ }));

    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(within(panel).getByRole('region', { name: 'Appel à candidatures' })).toHaveTextContent(
      `Poste visé : ${CONSEILLER.label}`,
    );
  });

  it('says an unknown fonction of the Cour de cassation has no vivier', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation');
    renderPage('', '/secretariat-general/csm/veille-des-postes/cour-de-cassation/greffiers/vivier');

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('says an unknown chambre of the Cour de cassation has no vivier', async () => {
    const list = vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation');
    renderPage(
      '',
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/chambre-du-conseil/vivier',
    );

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('asks the vivier under the filters and the search of the address, unknown values left out', async () => {
    const list = vivier([], 2);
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
    const list = vivier([GAUTHIER]);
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

  it('leaves out the filters and the export of a juridiction with no candidature in progress', async () => {
    vivier([]);
    renderPage();

    expect(await screen.findByText('Aucune candidature en cours pour ce poste')).toBeInTheDocument();
    expect(screen.queryByText('Filtrer par')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exporter le fichier Excel' })).not.toBeInTheDocument();
  });

  it('opens a candidature of the vivier with its appel', async () => {
    vivier([GAUTHIER]);
    const find = vi
      .spyOn($api.appelsACandidatures, 'findCandidature')
      .mockResolvedValue({ data: candidature() } as never);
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
      expect.objectContaining({ path: { appelId: 'appel-1', candidatureId: 'candidature-1' } }),
    );
    const headers = within(screen.getByRole('table')).getAllByRole('columnheader');
    expect(headers).toHaveLength(3);
    expect(headers.map((header) => header.textContent).join()).not.toMatch(/Poste actuel|Appel|Actions/);
    expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveClass(
      'bg-(--background-alt-blue-france)',
    );
  });

  it('shows beside the magistrat the comment of the secretariat general once it is written in the panel', async () => {
    const list = vivier([GAUTHIER]);
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockResolvedValue({ data: candidature() } as never);
    vi.spyOn($api.appelsACandidatures, 'writeCandidatureSgComment').mockResolvedValue({} as never);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Voir la candidature de GAUTHIER/ }));
    await user.type(
      await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ }),
      'À vérifier',
    );
    expect(
      within(screen.getByRole('table')).queryByRole('img', { name: 'Commentaire' }),
    ).not.toBeInTheDocument();

    list.mockClear();
    vivier([{ ...GAUTHIER, sgComment: { comment: 'À vérifier' } }]);
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(
      await within(screen.getByRole('table')).findByRole('img', { name: 'Commentaire' }),
    ).toBeInTheDocument();
  });

  it('asks before a link beside the panel loses the comment being typed', async () => {
    vivier([GAUTHIER]);
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockResolvedValue({ data: candidature() } as never);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Voir la candidature de GAUTHIER/ }));
    const field = await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ });
    await user.type(field, 'À vérifier');
    const link = within(screen.getByRole('table')).getByRole('link', { name: GAUTHIER.magistrat.name });

    await user.click(link);
    await user.click(await screen.findByRole('button', { name: 'Rester sur la page' }));
    expect(field).toHaveValue('À vérifier');

    await user.click(link);
    await user.click(await screen.findByRole('button', { name: 'Quitter sans enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
  });

  it('leaves the focus to the search clicked beside the panel', async () => {
    vivier([GAUTHIER]);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Voir la candidature/ }));
    await screen.findByRole('dialog');

    const search = screen.getByPlaceholderText('Rechercher un magistrat');
    await user.click(search);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(search).toHaveFocus();
  });

  it('moves from a candidature to the next one and back', async () => {
    const martin = {
      ...GAUTHIER,
      id: 'candidature-2',
      magistrat: { ...GAUTHIER.magistrat, name: 'MARTIN Paul' },
    };
    const list = vivier([GAUTHIER]);
    list.mockImplementation(
      async (options) =>
        ({
          data: {
            candidatureCount: 2,
            currentPageIndex: options.query?.page ?? 1,
            items: options.query?.page === 2 ? [martin] : [GAUTHIER],
            magistratStatuses: [],
            nextPageIndex: options.query?.page === 2 ? undefined : 2,
            poste: { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
            totalCount: 2,
          } satisfies ListedVivierDto,
        }) as never,
    );
    vi.spyOn($api.appelsACandidatures, 'findCandidature').mockImplementation(
      async (options) =>
        ({
          data: {
            ...candidature(),
            magistrat: {
              name:
                options.path.candidatureId === martin.id ? 'MARTIN Paul' : 'GAUTHIER Isabelle (ép. ROBERT)',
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

  it('comes back to the vivier from the appel of a candidature', async () => {
    vivier([GAUTHIER]);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Appel à candidatures général' }));
    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /Candidatures en cours - Cour d'appel de Reims/ }),
    ).toBeInTheDocument();
  });

  it('exports the vivier at once in the sort in progress when the table has no filter', async () => {
    vivier([GAUTHIER]);
    const download = vi
      .spyOn($api.veilleDesPostes, 'listVivierOfJuridictionAsExcel')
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
        path: { juridictionId: 'CA  REIMS' },
        query: { magistratStatuses: [], search: undefined, sortBy: 'magistrat', sortDesc: undefined },
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each(['?filters=magistratStatus:["UNVERIFIED"]', '?q=gauthier'])(
    'asks whether to keep the filters of %s and exports every line by default',
    async (searchParams) => {
      vivier([GAUTHIER], 2);
      const download = vi
        .spyOn($api.veilleDesPostes, 'listVivierOfJuridictionAsExcel')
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

  it('exports the lines of the filters and the sort in progress of a chambre', async () => {
    vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation').mockResolvedValue({
      data: {
        candidatureCount: 2,
        currentPageIndex: 1,
        items: [GAUTHIER],
        magistratStatuses: [],
        poste: { id: 'SOCIALE', label: 'Président de la chambre sociale de la Cour de cassation' },
        totalCount: 1,
      } satisfies ListedVivierDto,
    } as never);
    const download = vi
      .spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassationAsExcel')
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
          path: { fonction: 'PRESIDENT_DE_CHAMBRE' },
          query: {
            chambre: 'SOCIALE',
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
    vivier([GAUTHIER], 2);
    vi.mocked(saveBlob).mockClear();
    const { promise, resolve } = Promise.withResolvers<never>();
    vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridictionAsExcel').mockReturnValue(promise);
    renderPage('?q=gauthier');

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Exporter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await act(async () => resolve(exported()));

    expect(saveBlob).not.toHaveBeenCalled();
  });

  it('tells a failed export in a toast without a filter', async () => {
    vivier([GAUTHIER]);
    vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridictionAsExcel').mockRejectedValue(new Error('500'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Exporter le fichier Excel' }));

    await waitFor(() =>
      expect(errorToast).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: "L'export n'a pas pu être téléchargé" }),
      ),
    );
  });

  it('tells a failed export in the modal until another choice', async () => {
    vivier([GAUTHIER], 2);
    vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridictionAsExcel').mockRejectedValue(failureWith(404));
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

  it('leaves an error other than a missing juridiction to the error page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridiction').mockRejectedValue(new Error('500'));
    renderPage();

    expect(await screen.findByText('Erreur')).toBeInTheDocument();
  });

  it('keeps the vivier page and says in the table that a search failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const list = vivier([GAUTHIER]);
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

  it('never shows the vivier of a chambre while another loads or fails', async () => {
    let failOtherVivier: () => void = () => {};
    vi.spyOn($api.veilleDesPostes, 'listVivierOfCourDeCassation')
      .mockResolvedValueOnce({
        data: {
          candidatureCount: 1,
          currentPageIndex: 1,
          items: [GAUTHIER],
          magistratStatuses: [],
          poste: { id: 'SOCIALE', label: 'Président de la chambre sociale de la Cour de cassation' },
          totalCount: 1,
        } satisfies ListedVivierDto,
      } as never)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            failOtherVivier = resolve;
          }).then(() => httpAssert(new Response(null, { status: 404 }))) as never,
      );
    const chambreVivier =
      '/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre';
    renderPage('', `${chambreVivier}/chambre-sociale/vivier`, `${chambreVivier}/chambre-criminelle/vivier`);
    await screen.findByRole('link', { name: GAUTHIER.magistrat.name });

    await userEvent.click(screen.getByRole('link', { name: 'Autre vivier' }));

    expect(await screen.findByText('Chargement...')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: GAUTHIER.magistrat.name })).not.toBeInTheDocument();
    failOtherVivier();
    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
  });

  it('keeps a membre in their space without leading to the appel nor opening the candidature nor exporting the vivier', async () => {
    vivier([GAUTHIER]);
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
      ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES_COURS_D_APPEL,
    );
    expect(screen.getByRole('link', { name: 'CSM' })).toHaveAttribute('href', '/transparences?pouvoir=csm');
  });

  it('says the juridiction has no vivier', async () => {
    vi.spyOn($api.veilleDesPostes, 'listVivierOfJuridiction').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Poste introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Veille des postes' })).toHaveAttribute(
      'href',
      ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURS_D_APPEL,
    );
  });
});

function candidature(): FoundCandidatureDto {
  return {
    appel: APPEL,
    attachment: null,
    closedOn: null,
    comment: null,
    contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
    magistrat: {
      currentPoste: GAUTHIER.magistrat.currentPoste,
      grade: GAUTHIER.magistrat.grade,
      name: GAUTHIER.magistrat.name,
    },
    magistratStatus: GAUTHIER.magistratStatus,
    modifiedOn: null,
    priorProfession: null,
    relatedMagistrats: [],
    sgComment: { comment: null, lastChange: null, maxLength: 500 },
    spouse: null,
    status: { id: 'ACTIVE', label: 'Candidature active' },
    submittedOn: GAUTHIER.submittedOn,
    targetPoste: null,
    withdrawnOn: null,
  };
}
