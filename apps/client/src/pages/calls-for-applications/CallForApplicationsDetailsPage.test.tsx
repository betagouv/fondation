import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { Component, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundCallForApplicationsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { CallForApplicationsDetailsPage } from './CallForApplicationsDetailsPage';
import { CallsForApplicationsPage } from './CallsForApplicationsPage';
import { OngoingCallsForApplicationsTab, PastCallsForApplicationsTab } from './CallsForApplicationsTab';

const AUCH = { id: 'TJ  AUCH', label: "Tribunal judiciaire d'Auch", type: 'JUDICIAL_COURT' } as const;
const CAHORS = { id: 'TJ  CAHORS', label: 'Tribunal judiciaire de Cahors', type: 'JUDICIAL_COURT' } as const;
const CREATION: FoundCallForApplicationsDto['call']['history'][number] = {
  action: 'CREATED',
  at: '2026-11-20T09:00:00.000Z',
  by: { id: 'user-2', name: 'Hélène GARNIER' },
  changes: [],
};

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

const FOUND: FoundCallForApplicationsDto = {
  call: {
    canChange: true,
    canDelete: true,
    changeNeedsConfirmation: false,
    comment: null,
    createdOn: { day: 20, month: 11, year: 2026 },
    deadline: null,
    guidelinesAdaptations: [AUCH],
    history: [CREATION],
    id: 'call-1',
    lastUpdate: null,
    profiledPositions: [],
    publishedOn: null,
    status: { id: 'UNPUBLISHED', label: 'Non publié' },
    targetCourts: [AUCH, CAHORS],
    targetLabel: `${AUCH.label} et ${CAHORS.label}`,
    targetPositions: [],
    type: { id: 'SPECIFIC', label: 'Spécifique' },
    typeInSentence: 'spécifique',
  },
  heading: 'Appel à candidatures spécifique',
  period: { id: 'PAST', label: 'Passé' },
  title: 'Président de tribunal judiciaire',
};

/** what the client of the API throws on a 404 */
function notFound(): unknown {
  try {
    httpAssert(new Response(null, { status: 404 }));
  } catch (error) {
    return error;
  }
}

const DETAILS = '/secretariat-general/csm/appels-a-candidature/call-1';

function CurrentPath() {
  return <p data-testid="location">{useLocation().pathname}</p>;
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

function renderPage(options: { entries?: string[]; userId?: string } = {}) {
  const entries = options.entries ?? [DETAILS];
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  if (options.userId) client.setQueryData(authKeys.introspectSession(), { id: options.userId } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
              <NuqsTestingAdapter>
                <ErrorBoundary>
                  <CurrentPath />
                  <Routes>
                    <Route
                      element={<CallForApplicationsDetailsPage />}
                      path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS}
                    />
                    <Route
                      element={<CallsForApplicationsPage />}
                      path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS}
                    >
                      <Route
                        element={<OngoingCallsForApplicationsTab />}
                        path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING}
                      />
                      <Route
                        element={<PastCallsForApplicationsTab />}
                        path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST}
                      />
                    </Route>
                  </Routes>
                </ErrorBoundary>
              </NuqsTestingAdapter>
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

function found(data: FoundCallForApplicationsDto = FOUND) {
  vi.spyOn($api.callsForApplications, 'findCallForApplications').mockResolvedValue({ data } as never);
}

function emptyLists() {
  vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue({
    data: { items: [], total: 0 },
  } as never);
  vi.spyOn($api.magistrats, 'listUnrecognisedMagistratEmails').mockResolvedValue({
    data: { items: [], total: 0 },
  } as never);
}

const COUNSELLOR = { id: 'COUNSELLOR', label: 'Conseiller' } as const;

function courts(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `TJ  ${index}`,
    label: `Tribunal judiciaire ${index + 1}`,
    type: 'JUDICIAL_COURT' as const,
  }));
}

describe('CallForApplicationsDetailsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('says the call is not found once deleted', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplications').mockRejectedValue(notFound());
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Appel à candidatures introuvable' }),
    ).toBeInTheDocument();
  });

  it('leaves an error other than a missing call to the error page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn($api.callsForApplications, 'findCallForApplications').mockRejectedValue(new Error('500'));
    renderPage();

    expect(await screen.findByText('Erreur')).toBeInTheDocument();
  });

  it('marks only the courts for which the call adapts the guidelines', async () => {
    found();
    renderPage();

    const auch = await screen.findByText(AUCH.label);
    expect(auch.closest('li')).toHaveTextContent('LDG');
    expect(screen.getByText(CAHORS.label).closest('li')).not.toHaveTextContent('LDG');
  });

  it('counts the targets of a call in the title of their card', async () => {
    found();
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Cibles (2)' })).toBeInTheDocument();
  });

  it('names the types of court a general call targets without counting them', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        guidelinesAdaptations: [],
        targetCourts: [],
        targetLabel: "Cours d'appel et tribunaux judiciaires",
        type: { id: 'GENERAL', label: 'Général' },
        typeInSentence: 'général',
      },
    });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Cibles' })).toBeInTheDocument();
    expect(screen.getByText("Cours d'appel et tribunaux judiciaires").closest('li')).toBeInTheDocument();
  });

  it.each([
    { name: 'Agnès MARTIN', userId: 'user-1' },
    { name: 'vous', userId: 'user-3' },
  ])('names $name as who changed the call last', async ({ name, userId }) => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        lastUpdate: { at: '2026-11-25T10:00:00.000Z', by: { id: 'user-3', name: 'Agnès MARTIN' } },
      },
    });
    renderPage({ userId });

    expect(await screen.findByText(`25/11/2026 par ${name}`)).toBeInTheDocument();
  });

  it('says a call only created was never changed', async () => {
    found();
    renderPage();

    expect((await screen.findByText('Dernière mise à jour')).nextElementSibling).toHaveTextContent('Aucune');
  });

  it('shows five targets and the others on demand', async () => {
    found({ ...FOUND, call: { ...FOUND.call, guidelinesAdaptations: [], targetCourts: courts(7) } });
    renderPage();
    const user = userEvent.setup();

    expect(await screen.findByText('Tribunal judiciaire 5')).toBeInTheDocument();
    expect(screen.queryByText('Tribunal judiciaire 6')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voir les 2 autres' }));

    expect(screen.getByText('Tribunal judiciaire 7')).toBeInTheDocument();
  });

  it.each([
    { count: 5, more: null },
    { count: 6, more: "Voir l'autre" },
  ])('words the button for the targets past five with $count targets', async ({ count, more }) => {
    found({ ...FOUND, call: { ...FOUND.call, guidelinesAdaptations: [], targetCourts: courts(count) } });
    renderPage();

    await screen.findByText('Tribunal judiciaire 5');
    expect(screen.queryByRole('button', { name: /autre/ })?.textContent ?? null).toBe(more);
  });

  it('marks the positions the call profiles and writes the precision of each under the targets', async () => {
    const auditor = { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' } as const;
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        guidelinesAdaptations: [],
        profiledPositions: [
          {
            position: COUNSELLOR,
            precision: 'chargé de mission à la première présidence',
            precisionLabel: 'Précision du poste profilé de conseiller',
          },
          {
            position: auditor,
            precision: null,
            precisionLabel: "Précision du poste profilé d'auditeur 1er grade",
          },
        ],
        targetCourts: [],
        targetPositions: [{ id: 'FIRST_PRESIDENT', label: 'Premier président' }, COUNSELLOR, auditor],
        type: { id: 'CCASS', label: 'Cour de cassation' },
        typeInSentence: 'de la Cour de cassation',
      },
    });
    renderPage();

    const tagOf = (label: string) =>
      screen.getByText(label, { selector: '.fr-tag *, .fr-tag' }).closest('li');
    const note = (await screen.findByText('Précision du poste profilé de conseiller')).closest('ul');
    expect(
      within(note!)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Précision du poste profilé de conseillerchargé de mission à la première présidence',
      "Précision du poste profilé d'auditeur 1er gradePrécision à renseigner",
    ]);
    expect(tagOf('Conseiller')).toHaveTextContent('Profilé');
    expect(tagOf('Premier président')).not.toHaveTextContent('Profilé');
  });

  it('goes back to the list it came from', async () => {
    found({ ...FOUND, period: { id: 'PAST', label: 'Passé' } });
    emptyLists();
    renderPage({ entries: [ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING, DETAILS] });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(
      ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING,
    );
  });

  it('goes back to the list of its period when opened from an address', async () => {
    found();
    emptyLists();
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST);
  });

  it.each([
    { list: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING, period: { id: 'ONGOING', label: 'En cours' } },
    { list: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST, period: { id: 'PAST', label: 'Passé' } },
  ] as const)('brings the focus to the list of $period.label once deleted', async ({ list, period }) => {
    found({ ...FOUND, period });
    vi.spyOn($api.callsForApplications, 'deleteCallForApplications').mockResolvedValue({
      data: undefined,
    } as never);
    emptyLists();
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Supprimer' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Appels à candidatures' })).toHaveFocus(),
    );
    expect(screen.getByTestId('location')).toHaveTextContent(list);
  });
});
