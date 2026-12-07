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
import { ACTION_ICONS } from '@/shared/ui/icons';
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
    canGenerateDocument: false,
    canListApplications: false,
    changeNeedsConfirmation: false,
    comment: null,
    createdOn: { day: 20, month: 11, year: 2026 },
    deadline: null,
    deletionRefusal: null,
    document: null,
    documentMetadataRequired: false,
    guidelinesAdaptations: [AUCH],
    guidelinesAdaptedPositions: [],
    history: [CREATION],
    id: 'call-1',
    lastUpdate: null,
    profiledPositions: [],
    publishedOn: null,
    guidelinesAdaptationCheckRequired: false,
    status: { id: 'UNPUBLISHED', label: 'Non publié' },
    targetCourts: [AUCH, CAHORS],
    targetLabel: `${AUCH.label} et ${CAHORS.label}`,
    targetPositions: [],
    type: { id: 'SPECIFIC', label: 'Spécifique' },
    typeInSentence: 'spécifique',
  },
  heading: 'Appel à candidatures spécifique',
  period: { id: 'PAST', label: 'Passé' },
  signatories: [],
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
        guidelinesAdaptedPositions: [],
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

  it('says a call that cannot list applications has none without asking for its posts', async () => {
    found();
    const listPosts = vi.spyOn($api.callsForApplications, 'listCallForApplicationsPosts');
    renderPage();

    expect(
      await screen.findByText("Aucune candidature, car l'appel à candidatures n'est pas publié"),
    ).toBeInTheDocument();
    expect(listPosts).not.toHaveBeenCalled();
  });

  it('asks for the posts of a call that lists its applications', async () => {
    found({ ...FOUND, call: { ...FOUND.call, canListApplications: true } });
    const listPosts = vi
      .spyOn($api.callsForApplications, 'listCallForApplicationsPosts')
      .mockResolvedValue({ data: { items: [] } } as never);
    renderPage();

    expect(await screen.findByText("L'appel ne vise aucun poste")).toBeInTheDocument();
    expect(listPosts).toHaveBeenCalledWith(expect.objectContaining({ path: { callId: 'call-1' } }));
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
        guidelinesAdaptedPositions: [],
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

  it('generates the document with the dates of the call then opens it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 2));
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        canGenerateDocument: true,
        deadline: { day: 15, month: 1, year: 2027 },
        publishedOn: { day: 7, month: 12, year: 2026 },
      },
      period: { id: 'ONGOING', label: 'En cours' },
    });
    const generate = vi
      .spyOn($api.callsForApplications, 'generateCallForApplicationsDocument')
      .mockResolvedValue({ data: undefined } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Générer le document' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Générer le document' }),
    );

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`${DETAILS}/document`));
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          date: '2026-12-02',
          deadline: '2027-01-15',
          precisions: [],
          publishedOn: '2026-12-07',
          signatory: null,
        },
      }),
    );
    vi.useRealTimers();
  });

  it('opens the pdf of a validated document from its name beside its state and who created and validated it', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          status: { id: 'VALIDATED', label: 'Validé SG' },
          summary: 'Document validé par le SG',
          typeChangeDiscardsText: false,
        },
        documentMetadataRequired: true,
      },
    });
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockResolvedValue({
      data: {
        canDelete: false,
        pdfUrl: 'https://stockage.example/document.pdf',
        trace: {
          generated: { at: '2026-12-02T09:12:00.000Z', by: { id: 'anne', name: 'Anne ROY' } },
          updated: null,
          validated: { at: '2026-12-03T14:05:00.000Z', by: { id: 'sga', name: 'Claire DUPONT' } },
        },
      },
    } as never);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: FOUND.heading }));

    expect(open).toHaveBeenCalledWith('https://stockage.example/document.pdf', '_blank', 'noopener');
    expect(screen.getByText(/Créé le 02\/12\/2026 à .+ par Anne ROY/)).toBeInTheDocument();
    expect(screen.getByText(/Validé le 03\/12\/2026 à .+ par Claire DUPONT/)).toBeInTheDocument();
    expect(screen.getByText('Validé SG')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: `Modifier ${FOUND.heading}` })).toHaveAttribute(
      'href',
      `${DETAILS}/document`,
    );
    expect(screen.queryByRole('button', { name: `Supprimer ${FOUND.heading}` })).not.toBeInTheDocument();
  });

  it('opens a document that can no longer be edited to read it', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          status: { id: 'VALIDATED', label: 'Validé SG' },
          summary: 'Document validé par le SG',
          typeChangeDiscardsText: false,
        },
      },
    });
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockResolvedValue({
      data: {
        canDelete: false,
        canEdit: false,
        pdfUrl: null,
        trace: { generated: null, updated: null, validated: null },
      },
    } as never);
    renderPage();

    const view = await screen.findByRole('link', { name: `Voir ${FOUND.heading}` });
    expect(view).toHaveAttribute('href', `${DETAILS}/document`);
    expect(view).toHaveClass(ACTION_ICONS.details);
  });

  it.each([
    { canGenerateDocument: true, focused: () => screen.getByRole('button', { name: 'Générer le document' }) },
    {
      canGenerateDocument: false,
      focused: () => screen.getByText("Le document se génère tant que l'appel est en cours et non publié"),
    },
  ])(
    'brings the focus after the deletion of the draft to what replaces it: generation $canGenerateDocument',
    async ({ canGenerateDocument, focused }) => {
      const withDraft = {
        ...FOUND,
        call: {
          ...FOUND.call,
          canGenerateDocument,
          document: {
            status: { id: 'DRAFT', label: 'Brouillon' },
            summary: 'Document en brouillon',
            typeChangeDiscardsText: false,
          },
        },
      } as const;
      vi.spyOn($api.callsForApplications, 'findCallForApplications')
        .mockResolvedValueOnce({ data: withDraft } as never)
        .mockResolvedValue({ data: { ...withDraft, call: { ...withDraft.call, document: null } } } as never);
      vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockResolvedValue({
        data: { canDelete: true, pdfUrl: null, trace: { generated: null, updated: null, validated: null } },
      } as never);
      vi.spyOn($api.callsForApplications, 'deleteCallForApplicationsDocument').mockResolvedValue({
        data: undefined,
      } as never);
      renderPage();
      const user = userEvent.setup();

      await user.click(await screen.findByRole('button', { name: `Supprimer ${FOUND.heading}` }));
      await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

      await waitFor(() => expect(focused()).toHaveFocus());
    },
  );

  it('says the document could not be loaded instead of tracing it', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        canGenerateDocument: true,
        document: {
          status: { id: 'DRAFT', label: 'Brouillon' },
          summary: 'Document en brouillon',
          typeChangeDiscardsText: false,
        },
        documentMetadataRequired: true,
      },
    });
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockRejectedValue(
      new Error('500'),
    );
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent("Le document n'a pas pu être chargé");
  });

  it('keeps the name of a draft closed until the SG validates it', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          status: { id: 'DRAFT', label: 'Brouillon' },
          summary: 'Document en brouillon',
          typeChangeDiscardsText: false,
        },
        documentMetadataRequired: true,
      },
    });
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockResolvedValue({
      data: { canDelete: true, pdfUrl: null },
    } as never);
    renderPage();

    expect(await screen.findByRole('button', { name: `Supprimer ${FOUND.heading}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: FOUND.heading })).toBeDisabled();
  });

  it('tells why a call without document cannot generate one', async () => {
    found();
    renderPage();

    expect(
      await screen.findByText("Le document se génère tant que l'appel est en cours et non publié"),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Générer le document' })).not.toBeInTheDocument();
  });
});
