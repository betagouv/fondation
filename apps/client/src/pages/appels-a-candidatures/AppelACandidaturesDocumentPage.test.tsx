import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Component, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { type InitialEntry, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RECIPIENTS } from '@/features/appels-a-candidatures/components/recipients.fixture';
import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundAppelACandidaturesDocumentDto } from '@api/types';

import { AppelACandidaturesDocumentPage } from './AppelACandidaturesDocumentPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('ResizeObserver', NoopObserver);

const DETAILS = '/secretariat-general/csm/appels-a-candidature/appel-1';

const PAGE = '<html><body><div data-editable-content><p>Texte</p></div></body></html>';

const DRAFT: FoundAppelACandidaturesDocumentDto = {
  canDelete: true,
  canEdit: true,
  canValidate: false,
  date: { day: 2, month: 12, year: 2026 },
  editNeedsConfirmation: false,
  headings: [],
  isEdited: false,
  isOutdated: false,
  pdfUrl: null,
  printedFields: ['deadline'],
  recipients: RECIPIENTS,
  signatory: 'PRESIDENT_SIEGE',
  status: { id: 'DRAFT', label: 'Brouillon' },
  trace: { generated: null, updated: null, validated: null },
};

/** what the client of the API throws on a 404 */
function notFound(): unknown {
  try {
    httpAssert(new Response(null, { status: 404 }));
  } catch (error) {
    return error;
  }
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

function CurrentPath() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function BrowserBack() {
  const navigate = useNavigate();
  return (
    <button onClick={() => void navigate(-1)} type="button">
      Précédent
    </button>
  );
}

function renderPage(entries: InitialEntry[] = [`${DETAILS}/document`]) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  if (!vi.isMockFunction($api.appelsACandidatures.findAppelACandidatures))
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidatures').mockReturnValue(
      new Promise(() => {}) as never,
    );
  if (!vi.isMockFunction($api.appelsACandidatures.listAppelACandidaturesAttachments))
    vi.spyOn($api.appelsACandidatures, 'listAppelACandidaturesAttachments').mockReturnValue(
      new Promise(() => {}) as never,
    );

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
              <CurrentPath />
              <BrowserBack />
              <Routes>
                <Route
                  element={
                    <ErrorBoundary>
                      <AppelACandidaturesDocumentPage />
                    </ErrorBoundary>
                  }
                  path={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT}
                />
              </Routes>
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

const SIGNED: FoundAppelACandidaturesDocumentDto = {
  ...DRAFT,
  canDelete: false,
  canEdit: false,
  pdfUrl: 'https://stockage.example/document.pdf',
  status: { id: 'SIGNED', label: 'Validé Pdt' },
  trace: {
    generated: null,
    updated: null,
    validated: { at: '2026-12-03T14:05:00.000Z', by: { id: 'sga', name: 'Claire DUPONT' } },
  },
};

function found(data: FoundAppelACandidaturesDocumentDto) {
  vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesDocument').mockResolvedValue({ data } as never);
  vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesDocumentHtml').mockResolvedValue({
    data: PAGE,
  } as never);
}

describe('AppelACandidaturesDocumentPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the SG or the SGA validate a draft then goes back to the page of the appel', async () => {
    found({ ...DRAFT, canValidate: true });
    const validate = vi
      .spyOn($api.appelsACandidatures, 'validateAppelACandidaturesDocument')
      .mockResolvedValue({ data: undefined } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Valider le document' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${DETAILS}$`)));
    expect(validate).toHaveBeenCalledWith(expect.objectContaining({ path: { appelId: 'appel-1' } }));
    expect(
      screen.getByText(
        "Vous pouvez l'imprimer et le transmettre au président de formation ou à son suppléant pour signature",
      ),
    ).toBeInTheDocument();
  });

  it('tells an agent who generated and changed the draft and when', async () => {
    found({
      ...DRAFT,
      trace: {
        generated: { at: '2026-12-02T09:12:00.000Z', by: { id: 'anne', name: 'Anne ROY' } },
        updated: { at: '2026-12-02T10:40:00.000Z', by: { id: 'paul', name: 'Paul MARTIN' } },
        validated: null,
      },
    });
    renderPage();

    expect(
      await screen.findByText(
        /Créé le 02\/12\/2026 à .+ par Anne ROY - Modifié le 02\/12\/2026 à .+ par Paul MARTIN/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider le document' })).not.toBeInTheDocument();
  });

  it('names only once who generated then changed the draft', async () => {
    found({
      ...DRAFT,
      trace: {
        generated: { at: '2026-12-02T09:12:00.000Z', by: { id: 'anne', name: 'Anne ROY' } },
        updated: { at: '2026-12-02T10:40:00.000Z', by: { id: 'anne', name: 'Anne ROY' } },
        validated: null,
      },
    });
    renderPage();

    expect(
      await screen.findByText(
        /^Créé le 02\/12\/2026 à [^ ]+ - Modifié le 02\/12\/2026 à [^ ]+ par Anne ROY$/,
      ),
    ).toBeInTheDocument();
  });

  it('tells who validated the document and when then that it may be printed for signature', async () => {
    found({
      ...DRAFT,
      canDelete: false,
      pdfUrl: 'https://stockage.example/document.pdf',
      status: { id: 'VALIDATED', label: 'Validé SG' },
      trace: {
        generated: null,
        updated: null,
        validated: { at: '2026-12-03T14:05:00.000Z', by: { id: 'sga', name: 'Claire DUPONT' } },
      },
    });
    renderPage();

    expect(await screen.findByText(/Validé le 03\/12\/2026 à .+ par Claire DUPONT/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Vous pouvez l'imprimer et le transmettre au président de formation .+ pour signature/,
      ),
    ).toBeInTheDocument();
  });

  it('tells who validated the signed document and when without advising to print it for signature', async () => {
    found(SIGNED);
    renderPage();

    expect(
      await screen.findByText('Le document a été validé le 03/12/2026 par Claire DUPONT puis signé.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/pour signature/)).not.toBeInTheDocument();
  });

  it('keeps the banner of the signed version once the document is published with its appel', async () => {
    found({ ...SIGNED, status: { id: 'PUBLISHED', label: 'Publié' } });
    renderPage();

    expect(
      await screen.findByText('Le document a été validé le 03/12/2026 par Claire DUPONT puis signé.'),
    ).toBeInTheDocument();
  });

  it('asks an administrator to confirm before the edits of a published document then focuses the first one', async () => {
    found({
      ...SIGNED,
      canEdit: true,
      editNeedsConfirmation: true,
      status: { id: 'PUBLISHED', label: 'Publié' },
    });
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidatures').mockResolvedValue({
      data: {
        appel: {},
        heading: 'Appel à candidatures général',
        title: "Premier président de cour d'appel",
      },
    } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Modifier le document publié' }));
    expect(screen.queryByRole('button', { name: 'Civilité des destinataires' })).not.toBeInTheDocument();
    expect(
      await screen.findByText(
        "Si vous modifiez une information reprise dans le document, comme sa date, la date limite, ses destinataires ou son texte, il repassera en brouillon et devra être signé de nouveau. Sa version signée reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Modifier' }));

    expect(await screen.findByRole('button', { name: 'Civilité des destinataires' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier le document publié' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Éditer les métadonnées' })).toHaveFocus());
  });

  it('tells only that the document is signed when its validation is unknown', async () => {
    found({ ...SIGNED, trace: { ...SIGNED.trace, validated: null } });
    renderPage();

    expect(await screen.findByText('Le document est signé')).toBeInTheDocument();
  });

  it('opens the signed version from the banner', async () => {
    found(SIGNED);
    vi.spyOn($api.appelsACandidatures, 'listAppelACandidaturesAttachments').mockResolvedValue({
      data: {
        items: [],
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
    const opened = vi.spyOn($api.appelsACandidatures, 'openAppelACandidaturesAttachment').mockResolvedValue({
      data: { url: 'https://stockage.example/appel-signe.pdf' },
    } as never);
    const replace = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({
      close: vi.fn(),
      document: { write: vi.fn() },
      location: { replace },
    } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Voir la version signée' }));

    expect(opened).toHaveBeenCalledWith(
      expect.objectContaining({ path: { appelId: 'appel-1', fileId: 'signed' } }),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith('https://stockage.example/appel-signe.pdf'));
  });

  it('offers to update a document whose appel changed since its text was rewritten', async () => {
    found({ ...DRAFT, isEdited: true, isOutdated: true });
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidatures').mockResolvedValue({
      data: {
        appel: {},
        heading: 'Appel à candidatures général',
        title: "Premier président de cour d'appel",
      },
    } as never);
    const reset = vi
      .spyOn($api.appelsACandidatures, 'resetAppelACandidaturesDocumentText')
      .mockResolvedValue({ data: undefined } as never);
    renderPage();
    const user = userEvent.setup();

    expect(await screen.findByText("Ce document ne correspond plus à l'appel")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mettre à jour le document' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mettre à jour' }),
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Éditer les métadonnées' })).toHaveFocus());
    expect(reset).toHaveBeenCalledWith(expect.objectContaining({ path: { appelId: 'appel-1' } }));
  });

  it('changes the civility of a recipient in its own modal then closes it', async () => {
    found(DRAFT);
    const change = vi
      .spyOn($api.appelsACandidatures, 'changeAppelACandidaturesDocumentRecipients')
      .mockResolvedValue({ data: undefined } as never);
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Civilité des destinataires' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Civilité des destinataires' }));
    await user.click(
      within(dialog.getByRole('group', { name: RECIPIENTS[0]!.name })).getByRole('radio', { name: 'Madame' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Enregistrer les modifications' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Civilité des destinataires' })).not.toBeInTheDocument(),
    );
    expect(change).toHaveBeenCalledWith(expect.objectContaining({ path: { appelId: 'appel-1' } }));
  });

  it('goes back through the history so that the appel page then goes back to its list', async () => {
    found(DRAFT);
    renderPage([
      ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING,
      { pathname: DETAILS, state: FROM_PARENT },
      { pathname: `${DETAILS}/document`, state: FROM_PARENT },
    ]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${DETAILS}$`));
    await user.click(screen.getByRole('button', { name: 'Précédent' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING,
    );
  });

  it('goes up to the page of the appel rather than back to a page that is not its parent', async () => {
    found(DRAFT);
    renderPage([`${DETAILS}/document/text`, `${DETAILS}/document`]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Retour' }));

    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${DETAILS}$`));
  });

  it('leaves to the error page a document whose page cannot be rendered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesDocument').mockResolvedValue({
      data: DRAFT,
    } as never);
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesDocumentHtml').mockRejectedValue(
      new Error('500'),
    );
    renderPage();

    expect(await screen.findByText('Erreur')).toBeInTheDocument();
  });

  it.each([
    { first: 'findAppelACandidaturesDocument', pending: 'findAppelACandidaturesDocumentHtml' },
    { first: 'findAppelACandidaturesDocumentHtml', pending: 'findAppelACandidaturesDocument' },
  ] as const)(
    'sends an appel without document back to its page whichever 404 comes first: $first',
    async ({ first, pending }) => {
      vi.spyOn($api.appelsACandidatures, first).mockRejectedValue(notFound());
      vi.spyOn($api.appelsACandidatures, pending).mockReturnValue(new Promise(() => {}) as never);
      renderPage();

      await waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${DETAILS}$`)),
      );
    },
  );
});
