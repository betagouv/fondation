import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ArchivedSessionProvider } from '@/shared/context/archived-session';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { makeSummary } from '@/shared/storybook/summary.fixtures';
import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import { authKeys } from '@queries/auth.queries';

import { SummaryPage } from './SummaryPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
// jsdom cannot measure the caret the editor scrolls to
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
document.elementFromPoint = () => null;

const SUMMARY = makeSummary({ name: 'Camille DURAND', summary: { content: '' } });
const PATH = ROUTE_PATHS.SUMMARY.replace(':sessionId', 'session-1').replace(':fileId', 'file-1');
const SAVE_DELAY_MS = 2_000;
const NOT_SAVED = "La synthèse sur Camille DURAND n'a pas pu être enregistrée";

async function renderSummary(summary = SUMMARY) {
  vi.spyOn($api.summaries, 'detailSummary').mockResolvedValue({ data: summary } as never);
  vi.spyOn($api.sessions, 'detailsNominationSession').mockResolvedValue({ data: null } as never);

  const client = new QueryClient({
    defaultOptions: { mutations: { retryDelay: 1 }, queries: { retry: false } },
  });
  client.setQueryData(authKeys.introspectSession(), { id: 'sg-1', role: 'ADJOINT_SECRETAIRE_GENERAL' });

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <ArchivedSessionProvider>
              <MemoryRouter initialEntries={[PATH]}>
                <Routes>
                  <Route
                    element={
                      <>
                        <Link to="/ailleurs">Quitter la synthèse</Link>
                        <SummaryPage />
                      </>
                    }
                    path={ROUTE_PATHS.SUMMARY}
                  />
                  <Route element={<Link to={PATH}>Revenir à la synthèse</Link>} path="*" />
                </Routes>
              </MemoryRouter>
            </ArchivedSessionProvider>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );

  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
  const editor = await screen.findByRole('textbox', { name: 'Synthèse' });

  return {
    comeBack: async () => {
      await user.click(screen.getByRole('link', { name: 'Revenir à la synthèse' }));
      return screen.findByRole('textbox', { name: 'Synthèse' });
    },
    editor,
    leave: async () => {
      await user.click(screen.getByRole('link', { name: 'Quitter la synthèse' }));
      await act(() => vi.advanceTimersByTimeAsync(100));
    },
    notifications: within(screen.getByRole('region', { name: 'Notifications' })),
    write: async (text: string) => {
      await user.type(editor, text);
      await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS + 100));
    },
  };
}

describe('SummaryPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tells the summary is saved once the API took it', async () => {
    vi.spyOn($api.summaries, 'writeSummary').mockResolvedValue({} as never);
    const { write } = await renderSummary();

    await write('Parcours solide');

    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('finds the summary written on coming back to it', async () => {
    let savedContent = '';
    vi.spyOn($api.summaries, 'writeSummary').mockImplementation(async ({ body }) => {
      savedContent = body.content;
      return {} as never;
    });
    const { comeBack, leave, write } = await renderSummary();
    vi.spyOn($api.summaries, 'detailSummary').mockImplementation(
      async () => ({ data: makeSummary({ summary: { content: savedContent } }) }) as never,
    );

    await write('Parcours solide');
    await leave();

    expect(await comeBack()).toHaveTextContent('Parcours solide');
  });

  it('finds the summary not saved on coming back to it, still told not saved', async () => {
    vi.spyOn($api.summaries, 'writeSummary').mockRejectedValue(failureWith(500));
    const { comeBack, leave, write } = await renderSummary();
    vi.spyOn($api.summaries, 'detailSummary').mockRejectedValue(failureWith(504));

    await write('Parcours solide');
    await leave();

    expect(await comeBack()).toHaveTextContent('Parcours solide');
    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
  });

  it.each([
    ['its session was archived meanwhile', { ...SUMMARY, isArchived: true }],
    ['someone else started it meanwhile', { ...SUMMARY, summary: { ...SUMMARY.summary, canWrite: false } }],
  ])(
    'explains a summary refused because %s, and keeps it on screen to be copied without offering to send it again',
    async (_reason, summaryReadAgain) => {
      vi.spyOn($api.summaries, 'writeSummary').mockRejectedValue(failureWith(403));
      const { notifications, write } = await renderSummary();
      vi.spyOn($api.summaries, 'detailSummary').mockResolvedValue({ data: summaryReadAgain } as never);

      await write('Parcours solide');

      const editor = screen.getByRole('textbox', { name: 'Synthèse' });
      expect(editor).toHaveTextContent('Parcours solide');
      expect(editor).toHaveAttribute('contenteditable', 'false');
      expect(screen.getByText('Non enregistré')).toBeInTheDocument();
      expect(
        notifications.getByText(
          "La session a été archivée entre-temps, ou un autre agent du Secrétariat général a commencé cette synthèse : elle n'est plus modifiable.",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
    },
  );

  it('tells under the summary and in a message that it is not saved, and sends it again on demand', async () => {
    const writeSummary = vi.spyOn($api.summaries, 'writeSummary').mockRejectedValue(failureWith(500));
    const { notifications, write } = await renderSummary();

    await write('Parcours solide');

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();

    writeSummary.mockClear().mockResolvedValue({} as never);
    await userEvent.click(notifications.getByRole('button', { name: 'Réessayer' }));
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(writeSummary).toHaveBeenCalledExactlyOnceWith({
      body: { content: expect.stringContaining('Parcours solide') },
      path: { nominationFileId: 'file-1', sessionId: 'session-1' },
    });
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('tells a summary not saved without naming a magistrat it does not know', async () => {
    vi.spyOn($api.summaries, 'writeSummary').mockRejectedValue(failureWith(500));
    const { notifications, write } = await renderSummary({ ...SUMMARY, name: null });

    await write('Parcours solide');

    expect(notifications.getByText("La synthèse n'a pas pu être enregistrée")).toBeInTheDocument();
  });
});
