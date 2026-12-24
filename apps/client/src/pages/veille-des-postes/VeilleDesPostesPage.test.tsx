import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { BrowserRouter, Route, Routes } from 'react-router';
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
  commentPreview: null,
  installationDate: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', positionId: 1, title: 'Première présidente' },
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

  // the row left for a magistrat's page is kept in the history of the browser
  window.history.replaceState(null, '', path);
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NuqsTestingAdapter>
          <ToastProvider>
            <ConfirmModalProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<VeilleDesPostesPage />} path={PATHS.VEILLE_DES_POSTES}>
                    <Route element={<CourtsOfAppealTab />} path={PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL} />
                    <Route element={<JudicialCourtsTab />} path={PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS} />
                  </Route>
                  <Route element={null} path="*" />
                </Routes>
              </BrowserRouter>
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
      { ...ROW, ...commented },
      { ...ROW, ...commented, magistrat: null },
    ]);

    expect(
      await screen.findByRole('button', { name: 'Lire le commentaire du poste de CARON Hélène' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Lire le commentaire de la juridiction ${court}` }),
    ).toBeInTheDocument();
  });

  describe('with the same magistrat on two courts', () => {
    const commented = { ...ROW, commentPreview: { isCut: true, text: 'Souhaite partir…' } };
    const rows = [
      commented,
      { ...commented, magistrat: { ...ROW.magistrat, positionId: 2, title: 'Présidente' } },
    ];

    it.each([PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL, PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS])(
      'opens the position of the row clicked from %s',
      async (path) => {
        const findPositionVacancy = vi
          .spyOn($api.veilleDesPostes, 'findPositionVacancy')
          .mockReturnValue(new Promise(() => {}) as never);
        renderPage(path, rows);

        const buttons = await screen.findAllByRole('button', {
          name: 'Lire le commentaire du poste de CARON Hélène',
        });
        fireEvent.click(buttons[1]!);

        expect(await screen.findByText('Présidente')).toBeInTheDocument();
        expect(highlightedRows()).toEqual(['2']);
        expect(findPositionVacancy).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ path: { magistratId: 'magistrat', positionId: 2 } }),
        );
      },
    );

    it.each([PATHS.VEILLE_DES_POSTES_COURTS_OF_APPEAL, PATHS.VEILLE_DES_POSTES_JUDICIAL_COURTS])(
      'highlights on return only the row left from %s',
      async (path) => {
        renderPage(path, rows);

        const links = await screen.findAllByRole('link', { name: 'CARON Hélène' });
        fireEvent.click(links[1]!);
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
        act(() => window.history.back());

        await screen.findByRole('table');
        expect(highlightedRows()).toEqual(['2']);
      },
    );
  });
});

function highlightedRows() {
  return screen
    .getAllByRole('row')
    .filter((row) => row.classList.contains('bg-(--background-alt-blue-france)'))
    .map((row) => row.getAttribute('aria-rowindex'));
}
