import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RECIPIENTS } from '@/features/calls-for-applications/components/recipients.fixture';
import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundCallForApplicationsDocumentDto } from '@api/types';

import { EDIT_CONFIRMED } from './CallForApplicationsDocumentPage';
import { CallForApplicationsDocumentTextPage } from './CallForApplicationsDocumentTextPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('ResizeObserver', NoopObserver);
// jsdom cannot measure the caret the editor scrolls to
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

const PAGE = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';

const EDITED: FoundCallForApplicationsDocumentDto = {
  canDelete: true,
  canEdit: true,
  canValidate: false,
  date: { day: 2, month: 12, year: 2026 },
  editNeedsConfirmation: false,
  headings: [
    { label: 'Date limite', level: 2 },
    { label: 'Signature', level: 3 },
  ],
  isEdited: true,
  isOutdated: false,
  pdfUrl: null,
  printedFields: ['deadline'],
  recipients: RECIPIENTS,
  signatory: 'PRESIDENT_SIEGE',
  status: { id: 'DRAFT', label: 'Brouillon' },
  trace: { generated: null, updated: null, validated: null },
};

function renderPage(document: FoundCallForApplicationsDocumentDto, state?: unknown) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocument').mockResolvedValue({
    data: document,
  } as never);
  if (!vi.isMockFunction($api.callsForApplications.findCallForApplicationsDocumentHtml))
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockResolvedValue({
      data: PAGE,
    } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            {/** a data router since the guard of the unsaved changes blocks the navigation */}
            <RouterProvider
              router={createMemoryRouter(
                [
                  {
                    element: <CallForApplicationsDocumentTextPage />,
                    path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT_TEXT,
                  },
                  {
                    element: <p>Aperçu du document</p>,
                    path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT,
                  },
                ],
                {
                  initialEntries: [
                    {
                      pathname: '/secretariat-general/csm/appels-a-candidature/call-1/document/texte',
                      state,
                    },
                  ],
                },
              )}
            />
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CallForApplicationsDocumentTextPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('brings back the text generated from the call once confirmed', async () => {
    const reset = vi
      .spyOn($api.callsForApplications, 'resetCallForApplicationsDocumentText')
      .mockResolvedValue({ data: undefined } as never);
    renderPage(EDITED);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Revenir au texte généré' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revenir au texte généré' }),
    );

    expect(await screen.findByText('Aperçu du document')).toBeInTheDocument();
    expect(reset).toHaveBeenCalledWith(expect.objectContaining({ path: { callId: 'call-1' } }));
  });

  it('sends a document that can no longer be edited back to its preview', async () => {
    renderPage({ ...EDITED, canEdit: false });

    expect(await screen.findByText('Aperçu du document')).toBeInTheDocument();
  });

  it.each([
    ['sends back to its preview a published document whose edit was not confirmed', undefined, true],
    ['opens a published document whose edit its preview confirmed', EDIT_CONFIRMED, false],
  ] as const)('%s', async (_case, state, sentBack) => {
    renderPage(
      { ...EDITED, editNeedsConfirmation: true, status: { id: 'PUBLISHED', label: 'Publié' } },
      state,
    );

    if (sentBack) expect(await screen.findByText('Aperçu du document')).toBeInTheDocument();
    else expect(await screen.findByRole('button', { name: 'Revenir au texte généré' })).toBeInTheDocument();
  });

  it('leaves to the error page a document whose page cannot be rendered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockRejectedValue(
      new Error('500'),
    );
    renderPage(EDITED);

    expect(await screen.findByText(/Unexpected Application Error/)).toBeInTheDocument();
  });

  it('keeps the line breaks of the recipients and of the deadline', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockResolvedValue({
      data: '<html><body><div data-editable-content><p>Le président<br />à</p></div></body></html>',
    } as never);
    renderPage(EDITED);

    expect((await screen.findByText(/Le président/)).querySelector('br')).toBeInTheDocument();
  });

  it('keeps the link to the portail magistrature', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockResolvedValue({
      data: '<html><body><div data-editable-content><p>via le <a href="http://lolfi.test/portail/">portail magistrature</a></p></div></body></html>',
    } as never);
    renderPage(EDITED);

    expect(await screen.findByRole('link', { name: 'portail magistrature' })).toHaveAttribute(
      'href',
      'http://lolfi.test/portail/',
    );
  });

  it('sets a line back as the signature that the template places', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockResolvedValue({
      data: '<html><body><div data-editable-content><p>M. Paul MARTIN</p></div></body></html>',
    } as never);
    renderPage(EDITED);
    const user = userEvent.setup();

    // a click in the text needs a layout that jsdom lacks: the focus puts the caret in the only line
    const line = await screen.findByText('M. Paul MARTIN');
    expect(screen.getByRole('button', { name: 'Signature' })).toBeDisabled();
    act(() => line.closest<HTMLElement>('[contenteditable]')?.focus());
    expect(screen.getByRole('button', { name: 'Signature' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Signature' }));

    expect(screen.getByRole('heading', { level: 3, name: 'M. Paul MARTIN' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Signature' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('offers no heading for a template that styles none', async () => {
    renderPage({ ...EDITED, headings: [] });

    expect(await screen.findByText('Texte réécrit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Signature' })).not.toBeInTheDocument();
  });

  it('sends a document deleted meanwhile back to its preview even when its page answers first', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsDocumentHtml').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPage(EDITED);

    expect(await screen.findByText('Aperçu du document')).toBeInTheDocument();
  });

  it('offers no way back for a text that still follows the call', async () => {
    renderPage({ ...EDITED, isEdited: false });

    expect(await screen.findByText('Texte réécrit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revenir au texte généré' })).not.toBeInTheDocument();
  });
});
