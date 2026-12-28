import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { Component, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { type InitialEntry, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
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

const AUCH = {
  id: 'TJ  AUCH',
  label: "Tribunal judiciaire d'Auch",
  shortLabel: 'TJ Auch',
  type: 'TRIBUNAL_JUDICIAIRE',
} as const;
const CAHORS = {
  id: 'TJ  CAHORS',
  label: 'Tribunal judiciaire de Cahors',
  shortLabel: 'TJ Cahors',
  type: 'TRIBUNAL_JUDICIAIRE',
} as const;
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
  applicationCount: 0,
  call: {
    activeApplicationCount: 0,
    canChange: true,
    canChangeType: true,
    canDelete: true,
    canGenerateDocument: false,
    canListApplications: false,
    canPublish: false,
    changeNeedsConfirmation: false,
    comment: null,
    createdOn: { day: 20, month: 11, year: 2026 },
    deadline: null,
    deletionRefusal: null,
    document: null,
    documentMetadataRequired: false,
    guidelinesAdaptations: [AUCH],
    history: [CREATION],
    id: 'call-1',
    lastUpdate: null,
    publicationRefusal: null,
    published: null,
    publishedOn: null,
    guidelinesAdaptationCheckRequired: false,
    status: { id: 'UNPUBLISHED', label: 'Non publié' },
    targetJuridictions: [AUCH, CAHORS],
    targetJuridictionTypes: [],
    targetLabel: `${AUCH.label} et ${CAHORS.label}`,
    targetPositions: [],
    type: { id: 'SPECIFIC', label: 'Spécifique' },
    typeChangeRefusal: null,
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

/** what the client of the API throws on a refusal the API explains */
function refused(validationError: string): unknown {
  try {
    httpAssert(new Response(JSON.stringify({ validationError }), { status: 409 }));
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

function renderPage(options: { entries?: InitialEntry[]; userId?: string } = {}) {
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
}

function juridictions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `TJ  ${index}`,
    label: `Tribunal judiciaire ${index + 1}`,
    shortLabel: `TJ ${index + 1}`,
    type: 'TRIBUNAL_JUDICIAIRE' as const,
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

  function annexAttached(canRemove = true) {
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockResolvedValue({
      data: {
        items: [
          {
            addedAt: '2026-12-04T10:20:00.000Z',
            addedBy: null,
            canRemove,
            id: 'annex-1',
            name: 'Fiche de poste.pdf',
            size: 1_000,
            type: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
          },
        ],
        signedDocument: null,
        types: [{ multiple: true, pdfOnly: false, replaces: null, type: { id: 'OTHER', label: 'Autre' } }],
      },
    } as never);
  }

  it('shows the signed version with the document rather than with the attachments', async () => {
    found();
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockResolvedValue({
      data: {
        items: [
          {
            addedAt: '2026-12-04T10:20:00.000Z',
            addedBy: null,
            canRemove: true,
            id: 'annex-1',
            name: 'Fiche de poste.pdf',
            size: 1_000,
            type: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
          },
        ],
        signedDocument: {
          addedAt: '2026-12-05T16:40:00.000Z',
          addedBy: null,
          canRemove: true,
          id: 'signed',
          name: 'Appel signé.pdf',
          size: 245_000,
          type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
        },
        types: [],
      },
    } as never);
    renderPage();

    const signed = await screen.findByRole('list', { name: 'Version signée' });
    expect(within(signed).getByRole('button', { name: 'Appel signé' })).toBeInTheDocument();
    const attachments = screen.getByRole('list', { name: 'Pièces jointes' });
    expect(within(attachments).queryByRole('button', { name: 'Appel signé' })).not.toBeInTheDocument();
    expect(within(attachments).getByRole('button', { name: 'Fiche de poste' })).toBeInTheDocument();
  });

  it('opens an attachment in a single tab however quickly it is clicked again', async () => {
    found();
    annexAttached();
    vi.spyOn($api.callsForApplications, 'openCallForApplicationsAttachment').mockReturnValue(
      new Promise(() => {}) as never,
    );
    const open = vi.spyOn(window, 'open').mockReturnValue({
      close: vi.fn(),
      document: { write: vi.fn() },
      location: { replace: vi.fn() },
    } as never);
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    const file = within(attachments).getByRole('button', { name: 'Fiche de poste' });
    await user.click(file);
    await user.click(file);

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('removes an attachment of the call once confirmed', async () => {
    found();
    annexAttached();
    const remove = vi
      .spyOn($api.callsForApplications, 'removeCallForApplicationsAttachment')
      .mockResolvedValue({} as never);
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    expect(within(attachments).getByText('Annexe trame AàC')).toBeInTheDocument();
    await user.click(within(attachments).getByRole('button', { name: 'Supprimer Fiche de poste.pdf' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Supprimer le fichier ?' })).getByRole('button', {
        name: 'Supprimer',
      }),
    );

    expect(remove).toHaveBeenCalledWith(
      expect.objectContaining({ path: { callId: FOUND.call.id, fileId: 'annex-1' } }),
    );
  });

  it('brings the focus to the addition of an attachment once the last one is removed', async () => {
    found();
    annexAttached();
    vi.spyOn($api.callsForApplications, 'removeCallForApplicationsAttachment').mockImplementation(
      async () => {
        vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockResolvedValue({
          data: { items: [], signedDocument: null, types: [] },
        } as never);
        return {} as never;
      },
    );
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(within(attachments).getByRole('button', { name: 'Supprimer Fiche de poste.pdf' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Supprimer le fichier ?' })).getByRole('button', {
        name: 'Supprimer',
      }),
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Ajouter une pièce jointe' })).toHaveFocus(),
    );
  });

  function signedVersionAttached(canRemove: boolean) {
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockResolvedValue({
      data: {
        items: [],
        signedDocument: {
          addedAt: '2026-12-05T16:40:00.000Z',
          addedBy: null,
          canRemove,
          id: 'signed',
          name: 'Appel signé.pdf',
          size: 245_000,
          type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
        },
        types: [],
      },
    } as never);
  }

  it('warns before removing the signed version that the call will no longer be Validé Pdt', async () => {
    found();
    signedVersionAttached(true);
    renderPage();
    const user = userEvent.setup();

    const signed = await screen.findByRole('list', { name: 'Version signée' });
    await user.click(within(signed).getByRole('button', { name: 'Supprimer Appel signé.pdf' }));

    expect(
      await screen.findByText(
        `La version signée "Appel signé.pdf" sera supprimée et l'appel ne sera plus "Validé Pdt"`,
      ),
    ).toBeVisible();
  });

  it('removes the signed version by its own route once confirmed', async () => {
    found();
    signedVersionAttached(true);
    const remove = vi
      .spyOn($api.callsForApplications, 'removeCallForApplicationsSignedDocument')
      .mockResolvedValue({} as never);
    renderPage();
    const user = userEvent.setup();

    const signed = await screen.findByRole('list', { name: 'Version signée' });
    await user.click(within(signed).getByRole('button', { name: 'Supprimer Appel signé.pdf' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Supprimer le fichier ?' })).getByRole('button', {
        name: 'Supprimer',
      }),
    );

    expect(remove).toHaveBeenCalledWith(
      expect.objectContaining({ path: { callId: FOUND.call.id, fileId: 'signed' } }),
    );
  });

  it('offers to rename the signed version of a published call, not to remove it', async () => {
    found({ ...FOUND, call: { ...FOUND.call, changeNeedsConfirmation: true } });
    signedVersionAttached(false);
    renderPage();

    const signed = await screen.findByRole('list', { name: 'Version signée' });
    expect(within(signed).getByRole('button', { name: 'Renommer Appel signé.pdf' })).toBeInTheDocument();
    expect(within(signed).queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();
  });

  it('tells why the removal of an attachment is refused', async () => {
    found();
    annexAttached();
    vi.spyOn($api.callsForApplications, 'removeCallForApplicationsAttachment').mockRejectedValue(
      refused('Seul un administrateur peut modifier ou supprimer un appel publié'),
    );
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(within(attachments).getByRole('button', { name: 'Supprimer Fiche de poste.pdf' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Supprimer le fichier ?' })).getByRole('button', {
        name: 'Supprimer',
      }),
    );

    expect(
      await screen.findByText('Seul un administrateur peut modifier ou supprimer un appel publié'),
    ).toBeInTheDocument();
  });

  it('renames an attachment of the call and keeps its extension', async () => {
    found();
    annexAttached();
    const rename = vi
      .spyOn($api.callsForApplications, 'renameCallForApplicationsAttachment')
      .mockResolvedValue({} as never);
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(within(attachments).getByRole('button', { name: 'Renommer Fiche de poste.pdf' }));
    const name = screen.getByRole('textbox', { name: /Nom de la pièce jointe/ });
    await user.clear(name);
    await user.type(name, 'Fiche du poste de Lyon');
    await user.click(screen.getByRole('button', { name: 'Renommer' }));

    expect(rename).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { name: 'Fiche du poste de Lyon' },
        path: { callId: FOUND.call.id, fileId: 'annex-1' },
      }),
    );
  });

  it('loads the attachments again once asked', async () => {
    found();
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockRejectedValueOnce(
      new Error('500'),
    );
    renderPage();
    const user = userEvent.setup();

    const failure = await screen.findByText("Les pièces jointes n'ont pas pu être chargées");
    annexAttached();
    await user.click(within(failure.parentElement!).getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('list', { name: 'Pièces jointes' })).toBeInTheDocument();
  });

  it('leaves the attachments of a published call to an administrator', async () => {
    found({ ...FOUND, call: { ...FOUND.call, canChange: false, changeNeedsConfirmation: true } });
    annexAttached(false);
    renderPage();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    expect(within(attachments).queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();
    expect(within(attachments).queryByRole('button', { name: /Renommer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter une pièce jointe' })).not.toBeInTheDocument();
  });

  it('shows no list for a call without attachment', async () => {
    found();
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsAttachments').mockResolvedValue({
      data: { items: [], signedDocument: null, types: [] },
    } as never);
    renderPage();

    const add = await screen.findByRole('button', { name: 'Ajouter une pièce jointe' });
    await waitFor(() => expect(add).toBeEnabled());
    expect(screen.queryByRole('list', { name: 'Pièces jointes' })).not.toBeInTheDocument();
  });

  it('asks to confirm before attaching a file to a published call', async () => {
    found({ ...FOUND, call: { ...FOUND.call, changeNeedsConfirmation: true } });
    annexAttached();
    renderPage();
    const user = userEvent.setup();

    await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(screen.getByRole('button', { name: 'Ajouter une pièce jointe' }));

    expect(
      screen.getByRole('dialog', { name: "Ajouter une pièce jointe à l'appel à candidatures publié ?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('combobox', { name: /Type/ })).toBeInTheDocument();
  });

  it('recalls the publication before removing an attachment of a published call', async () => {
    found({ ...FOUND, call: { ...FOUND.call, changeNeedsConfirmation: true } });
    annexAttached();
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(within(attachments).getByRole('button', { name: 'Supprimer Fiche de poste.pdf' }));

    expect(screen.getByRole('dialog', { name: 'Supprimer le fichier ?' })).toHaveTextContent(
      'est déjà publié',
    );
  });

  it('recalls the publication before renaming an attachment of a published call', async () => {
    found({ ...FOUND, call: { ...FOUND.call, changeNeedsConfirmation: true } });
    annexAttached();
    renderPage();
    const user = userEvent.setup();

    const attachments = await screen.findByRole('list', { name: 'Pièces jointes' });
    await user.click(within(attachments).getByRole('button', { name: 'Renommer Fiche de poste.pdf' }));

    expect(
      screen.getByRole('dialog', { name: "Renommer une pièce jointe de l'appel à candidatures publié ?" }),
    ).toHaveTextContent('est déjà publié');
    await user.click(screen.getByRole('button', { name: 'Renommer' }));
    expect(await screen.findByRole('textbox', { name: /Nom de la pièce jointe/ })).toBeInTheDocument();
  });

  it('marks only the juridictions for which the call adapts the guidelines', async () => {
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

  it('names the types of juridiction a general call targets without counting them', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        guidelinesAdaptations: [],
        targetJuridictions: [],
        targetJuridictionTypes: [
          { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
          { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
        ],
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

  it('tells who published the call and when', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        published: { at: '2026-12-05T09:30:00.000Z', by: { id: 'user-3', name: 'Agnès MARTIN' } },
      },
    });
    renderPage();

    expect((await screen.findByText('Publication confirmée le')).nextElementSibling).toHaveTextContent(
      '05/12/2026 par Agnès MARTIN',
    );
  });

  it('leaves out the updates before the publication of the call', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        published: { at: '2026-12-05T09:30:00.000Z', by: { id: 'user-3', name: 'Agnès MARTIN' } },
      },
    });
    renderPage();

    await screen.findByText('Publication confirmée le');
    expect(screen.queryByText('Dernière mise à jour')).not.toBeInTheDocument();
  });

  it('says nothing of a publication while the call is unpublished', async () => {
    found();
    renderPage();

    await screen.findByText('Dernière mise à jour');
    expect(screen.queryByText('Publication confirmée le')).not.toBeInTheDocument();
  });

  it('says a call only created was never changed', async () => {
    found();
    renderPage();

    expect((await screen.findByText('Dernière mise à jour')).nextElementSibling).toHaveTextContent('Aucune');
  });

  it('shows no period for a call without deadline', async () => {
    found({ ...FOUND, period: { id: 'ONGOING', label: 'En cours' } });
    renderPage();

    expect((await screen.findByText('Date limite')).nextElementSibling).toHaveTextContent(/^Non renseignée$/);
  });

  it('shows the period of a call beside its deadline', async () => {
    found({
      ...FOUND,
      call: { ...FOUND.call, deadline: { day: 15, month: 1, year: 2027 } },
      period: { id: 'ONGOING', label: 'En cours' },
    });
    renderPage();

    const deadline = (await screen.findByText('Date limite')).nextElementSibling;
    expect(deadline).toHaveTextContent('15/01/2027');
    expect(deadline).toHaveTextContent('En cours');
  });

  it('says a call that cannot list applications has none without asking for its posts', async () => {
    found();
    const listPosts = vi.spyOn($api.callsForApplications, 'listCallForApplicationsPosts');
    renderPage();

    expect(
      await screen.findByText("Aucune candidature : l'appel n'est pas encore publié"),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Candidatures reçues' })).toBeInTheDocument();
    expect(listPosts).not.toHaveBeenCalled();
  });

  it.each([
    { active: 5, title: 'Candidatures reçues (5 actives sur 8)', total: 8 },
    { active: 5, title: 'Candidatures reçues (5 actives)', total: 5 },
    { active: 1, title: 'Candidatures reçues (1 active sur 3)', total: 3 },
    { active: 0, title: 'Candidatures reçues (0 active sur 3)', total: 3 },
    { active: 0, title: 'Candidatures reçues (0)', total: 0 },
  ])('titles the card of the applications "$title"', async ({ active, title, total }) => {
    found({
      ...FOUND,
      applicationCount: total,
      call: { ...FOUND.call, activeApplicationCount: active, canListApplications: true },
    });
    vi.spyOn($api.callsForApplications, 'listCallForApplicationsPosts').mockResolvedValue({
      data: { groups: [] },
    } as never);
    renderPage();

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });

  it('asks for the posts of a call that lists its applications', async () => {
    found({ ...FOUND, call: { ...FOUND.call, canListApplications: true } });
    const listPosts = vi
      .spyOn($api.callsForApplications, 'listCallForApplicationsPosts')
      .mockResolvedValue({ data: { groups: [] } } as never);
    renderPage();

    expect(await screen.findByText("L'appel ne vise aucun poste")).toBeInTheDocument();
    expect(listPosts).toHaveBeenCalledWith(expect.objectContaining({ path: { callId: 'call-1' } }));
  });

  it('shows ten juridictions of a specific call by their short name and the others on demand', async () => {
    found({
      ...FOUND,
      call: { ...FOUND.call, guidelinesAdaptations: [], targetJuridictions: juridictions(12) },
    });
    renderPage();
    const user = userEvent.setup();

    expect(await screen.findByText('TJ 10')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Tribunal judiciaire 10')).toHaveClass('fr-sr-only');
    expect(screen.queryByText('Tribunal judiciaire 11')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voir les 2 autres' }));

    expect(screen.getByText('Tribunal judiciaire 12')).toBeInTheDocument();
  });

  it.each([
    { count: 10, more: null },
    { count: 11, more: "Voir l'autre" },
  ])('words the button for the juridictions past ten with $count juridictions', async ({ count, more }) => {
    found({
      ...FOUND,
      call: { ...FOUND.call, guidelinesAdaptations: [], targetJuridictions: juridictions(count) },
    });
    renderPage();

    await screen.findByText('Tribunal judiciaire 10');
    expect(screen.queryByRole('button', { name: /autre/ })?.textContent ?? null).toBe(more);
  });

  it('marks the posts the call profiles and writes under the targets only the precisions filled', async () => {
    const post = {
      adaptsGuidelines: false,
      chamber: null,
      precision: null,
      precisionLabel: null,
      profiled: false,
      profiledPostId: null,
    } as const;
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        guidelinesAdaptations: [],
        targetJuridictions: [],
        targetPositions: [
          {
            ...post,
            id: 'post-1',
            label: 'Premier président',
            position: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
            title: 'Premier président',
          },
          {
            ...post,
            id: 'post-2',
            label: 'Conseiller (profilé)',
            position: { id: 'COUNSELLOR', label: 'Conseiller' },
            precision: 'chargé de mission à la première présidence',
            precisionLabel: 'Précision du poste profilé de conseiller',
            profiled: true,
            profiledPostId: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a',
            title: 'Conseiller',
          },
          {
            ...post,
            id: 'post-3',
            label: 'Auditeur 1er grade (profilé)',
            position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
            precisionLabel: "Précision du poste profilé d'auditeur 1er grade",
            profiled: true,
            title: 'Auditeur 1er grade',
          },
        ],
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
    ).toEqual(['Précision du poste profilé de conseillerchargé de mission à la première présidence']);
    expect(tagOf('Conseiller')).toHaveTextContent('Profilé');
    expect(tagOf('Premier président')).not.toHaveTextContent('Profilé');
  });

  it('goes back to the list it came from', async () => {
    found({ ...FOUND, period: { id: 'PAST', label: 'Passé' } });
    emptyLists();
    renderPage({
      entries: [ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING, { pathname: DETAILS, state: FROM_PARENT }],
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(
      ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING,
    );
  });

  it('goes up to the list of its period rather than back to a page that is not its list', async () => {
    found({ ...FOUND, period: { id: 'PAST', label: 'Passé' } });
    emptyLists();
    renderPage({ entries: [ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING, DETAILS] });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST);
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

  it('warns that the signed version online no longer matches a published call', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          editNeedsConfirmation: false,
          isGenerated: true,
          signedVersionOutdated: true,
          status: { id: 'DRAFT', label: 'Brouillon' },
          summary: "Document de l'appel en brouillon",
          typeChangeDiscardsText: false,
        },
        status: { id: 'PUBLISHED', label: 'Publié' },
      },
    });
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockReturnValue(
      new Promise(() => {}) as never,
    );
    renderPage();

    expect(
      await screen.findByText(
        "La version signée en ligne sur le site du CSM ne correspond plus à l'appel. Elle y reste jusqu'à l'ajout de la nouvelle version signée",
      ),
    ).toBeInTheDocument();
  });

  it('shows a call signed without a generated document without loading a document it does not have', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          editNeedsConfirmation: false,
          isGenerated: false,
          signedVersionOutdated: false,
          status: { id: 'SIGNED', label: 'Validé Pdt' },
          summary: "Document de l'appel validé par le président",
          typeChangeDiscardsText: false,
        },
      },
    });
    const findDocument = vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument');
    renderPage();

    expect(await screen.findByText('Version signée ajoutée aux pièces jointes')).toBeInTheDocument();
    expect(screen.getByText('Validé Pdt')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Modifier / })).not.toBeInTheDocument();
    expect(findDocument).not.toHaveBeenCalled();
  });

  it('warns that the signed version online no longer matches a call published without a generated document', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          editNeedsConfirmation: true,
          isGenerated: false,
          signedVersionOutdated: true,
          status: { id: 'PUBLISHED', label: 'Publié' },
          summary: "Document de l'appel publié",
          typeChangeDiscardsText: false,
        },
        status: { id: 'PUBLISHED', label: 'Publié' },
      },
    });
    renderPage();

    expect(
      await screen.findByText(
        "La version signée en ligne sur le site du CSM ne correspond plus à l'appel. Elle y reste jusqu'à l'ajout de la nouvelle version signée",
      ),
    ).toBeInTheDocument();
  });

  it('tells why a signed call past its deadline offers no publication', async () => {
    const refusal =
      "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel";
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        canPublish: false,
        document: {
          editNeedsConfirmation: false,
          isGenerated: false,
          signedVersionOutdated: false,
          status: { id: 'SIGNED', label: 'Validé Pdt' },
          summary: "Document de l'appel validé par le président",
          typeChangeDiscardsText: false,
        },
        publicationRefusal: refusal,
      },
    });
    renderPage();

    expect(await screen.findByText(refusal)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
  });

  it('opens the pdf of a validated document from its name beside its state and who created and validated it', async () => {
    found({
      ...FOUND,
      call: {
        ...FOUND.call,
        document: {
          editNeedsConfirmation: false,
          isGenerated: true,
          signedVersionOutdated: false,
          status: { id: 'VALIDATED', label: 'Validé SG' },
          summary: "Document de l'appel validé par le SG",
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
          editNeedsConfirmation: false,
          isGenerated: true,
          signedVersionOutdated: false,
          status: { id: 'VALIDATED', label: 'Validé SG' },
          summary: "Document de l'appel validé par le SG",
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
      focused: () =>
        screen.getByText(
          "Le document ne peut plus être généré car l'appel est publié ou sa date limite est passée",
        ),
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
            isGenerated: true,
            status: { id: 'DRAFT', label: 'Brouillon' },
            summary: "Document de l'appel en brouillon",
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
          editNeedsConfirmation: false,
          isGenerated: true,
          signedVersionOutdated: false,
          status: { id: 'DRAFT', label: 'Brouillon' },
          summary: "Document de l'appel en brouillon",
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
          editNeedsConfirmation: false,
          isGenerated: true,
          signedVersionOutdated: false,
          status: { id: 'DRAFT', label: 'Brouillon' },
          summary: "Document de l'appel en brouillon",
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
      await screen.findByText(
        "Le document ne peut plus être généré car l'appel est publié ou sa date limite est passée",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Générer le document' })).not.toBeInTheDocument();
  });
});
