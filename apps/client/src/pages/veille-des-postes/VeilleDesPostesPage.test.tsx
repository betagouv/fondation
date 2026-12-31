import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type {
  ListedMagistratsCourDeCassationDto,
  ListedPremiersPresidentsCourDAppelDto,
  ListedPresidentsTribunalJudiciaireDto,
} from '@api/types';

import { CoursDAppelTab } from './CoursDAppelTab';
import { TribunauxJudiciairesTab } from './TribunauxJudiciairesTab';
import { VeilleDesPostesPage } from './VeilleDesPostesPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

const PAGE = {
  alerts: [],
  currentPageIndex: 1,
  deadlines: [],
  statuses: [],
  totalCount: 1,
};

const ROW = {
  alerts: [],
  candidatureCount: 2,
  commentPreview: null,
  installationDate: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', title: 'Première présidente' },
  status: { detail: null, hint: null, id: 'OCCUPIED' as const, label: 'Occupé', reason: null },
};

const PATHS = ROUTE_PATHS.TRANSPARENCES.CSM;

type Row = Omit<ListedPremiersPresidentsCourDAppelDto['items'][number], 'juridiction'>;

function renderPage(path: string, rows: Row[] = [ROW]) {
  vi.spyOn($api.veilleDesPostes, 'listPremiersPresidentsCourDAppel').mockResolvedValue({
    data: {
      ...PAGE,
      items: rows.map((row, index) => ({
        ...row,
        juridiction: { id: index === 0 ? 'CA-LYON' : `CA-${index}`, label: "Cour d'appel de Lyon" },
      })),
    } satisfies ListedPremiersPresidentsCourDAppelDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'listMagistratsCourDeCassation').mockResolvedValue({
    data: { ...PAGE, fonctions: [], items: [] } satisfies ListedMagistratsCourDeCassationDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'listPresidentsTribunalJudiciaire').mockResolvedValue({
    data: {
      ...PAGE,
      items: rows.map((row, index) => ({
        ...row,
        juridiction: { id: index === 0 ? 'TJ-LYON' : `TJ-${index}`, label: 'Tribunal judiciaire de Lyon' },
        ressort: { id: 'CA-LYON', label: 'Lyon' },
      })),
      ressorts: [],
    } satisfies ListedPresidentsTribunalJudiciaireDto,
  } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NuqsTestingAdapter>
          <ToastProvider>
            <ConfirmModalProvider>
              <DataMemoryRouter initialEntries={[path]}>
                <Routes>
                  <Route element={<VeilleDesPostesPage />} path={PATHS.VEILLE_DES_POSTES}>
                    <Route element={<CoursDAppelTab />} path={PATHS.VEILLE_DES_POSTES_COURS_D_APPEL} />
                    <Route
                      element={<TribunauxJudiciairesTab />}
                      path={PATHS.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES}
                    />
                  </Route>
                </Routes>
              </DataMemoryRouter>
            </ConfirmModalProvider>
          </ToastProvider>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('VeilleDesPostesPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [PATHS.VEILLE_DES_POSTES_COURS_D_APPEL, '/cours-d-appel/CA-LYON/vivier'],
    [PATHS.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES, '/tribunaux-judiciaires/TJ-LYON/vivier'],
  ])('keeps a membre in their space from %s', async (path, vivier) => {
    renderPage(path);

    expect(await screen.findByRole('link', { name: /^2 candidatures en cours/ })).toHaveAttribute(
      'href',
      `${PATHS.VEILLE_DES_POSTES}${vivier}`,
    );
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toEqual(
      expect.arrayContaining([
        '/transparences?pouvoir=csm',
        PATHS.VEILLE_DES_POSTES_COURS_D_APPEL,
        PATHS.VEILLE_DES_POSTES_COUR_DE_CASSATION,
        PATHS.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES,
      ]),
    );
    expect(links.filter((href) => href?.startsWith('/secretariat-general'))).toEqual([]);
  });

  it.each([
    [PATHS.VEILLE_DES_POSTES_COURS_D_APPEL, "Cour d'appel de Lyon"],
    [PATHS.VEILLE_DES_POSTES_TRIBUNAUX_JUDICIAIRES, 'Tribunal judiciaire de Lyon'],
  ])('names the poste in the buttons of its row from %s', async (path, juridiction) => {
    const commented = { commentPreview: { isCut: true, text: 'Souhaite partir…' } };
    renderPage(path, [
      { ...ROW, ...commented },
      { ...ROW, ...commented, magistrat: null },
    ]);

    expect(
      await screen.findByRole('button', { name: 'Lire le commentaire du poste de CARON Hélène' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Lire le commentaire de la juridiction ${juridiction}` }),
    ).toBeInTheDocument();
  });
});
