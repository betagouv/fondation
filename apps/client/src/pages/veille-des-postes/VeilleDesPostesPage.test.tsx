import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type {
  ListedCourtOfAppealFirstPresidentsDto,
  ListedCourtOfCassationHoldersDto,
  ListedJudicialCourtPresidentsDto,
} from '@api/types';

import { CourtsOfAppealTab } from './CourtsOfAppealTab';
import { JudicialCourtsTab } from './JudicialCourtsTab';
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
  applicationCount: 2,
  attachmentCount: 0,
  commentPreview: null,
  installationDate: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', title: 'Première présidente' },
  status: { detail: null, hint: null, id: 'OCCUPIED' as const, label: 'Occupé', reason: null },
};

const PATHS = ROUTE_PATHS.TRANSPARENCES.CSM;

type Row = Omit<ListedCourtOfAppealFirstPresidentsDto['items'][number], 'court'>;

function renderPage(path: string, rows: Row[] = [ROW]) {
  vi.spyOn($api.veilleDesPostes, 'listCourtOfAppealFirstPresidents').mockResolvedValue({
    data: {
      ...PAGE,
      items: rows.map((row, index) => ({
        ...row,
        court: { id: index === 0 ? 'CA-LYON' : `CA-${index}`, label: "Cour d'appel de Lyon" },
      })),
    } satisfies ListedCourtOfAppealFirstPresidentsDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'listCourtOfCassationHolders').mockResolvedValue({
    data: { ...PAGE, items: [], positions: [] } satisfies ListedCourtOfCassationHoldersDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'listJudicialCourtPresidents').mockResolvedValue({
    data: {
      ...PAGE,
      items: rows.map((row, index) => ({
        ...row,
        court: { id: index === 0 ? 'TJ-LYON' : `TJ-${index}`, label: 'Tribunal judiciaire de Lyon' },
        ressort: { id: 'CA-LYON', label: 'Lyon' },
      })),
      ressorts: [],
    } satisfies ListedJudicialCourtPresidentsDto,
  } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NuqsTestingAdapter>
          <ToastProvider>
            <ConfirmModalProvider>
              <MemoryRouter initialEntries={[path]}>
                <Routes>
                  <Route element={<VeilleDesPostesPage />} path={PATHS.VEILLE_DES_POSTES}>
                    <Route element={<CourtsOfAppealTab />} path={PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL} />
                    <Route element={<JudicialCourtsTab />} path={PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS} />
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

describe('VeilleDesPostesPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL, '/cours-d-appel/CA-LYON/vivier'],
    [PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS, '/tribunaux-judiciaires/TJ-LYON/vivier'],
  ])('keeps a member in their space from %s', async (path, pool) => {
    renderPage(path);

    expect(await screen.findByRole('link', { name: /^2 candidatures en cours/ })).toHaveAttribute(
      'href',
      `${PATHS.VEILLE_DES_POSTES}${pool}`,
    );
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toEqual(
      expect.arrayContaining([
        '/transparences?pouvoir=csm',
        PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL,
        PATHS.VEILLE_DES_POSTES_COURT_OF_CASSATION,
        PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS,
      ]),
    );
    expect(links.filter((href) => href?.startsWith('/secretariat-general'))).toEqual([]);
  });

  it.each([
    [PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL, "Cour d'appel de Lyon"],
    [PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS, 'Tribunal judiciaire de Lyon'],
  ])('names the position in the buttons of its row from %s', async (path, court) => {
    const commented = { commentPreview: { isCut: true, text: 'Souhaite partir…' } };
    renderPage(path, [
      { ...ROW, ...commented, attachmentCount: 1 },
      { ...ROW, ...commented, magistrat: null },
    ]);

    expect(
      await screen.findByRole('button', { name: 'Voir le justificatif de la vacance de CARON Hélène' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Lire le commentaire du poste de CARON Hélène' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Lire le commentaire de la juridiction ${court}` }),
    ).toBeInTheDocument();
  });
});
