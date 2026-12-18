import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ArchivedSessionProvider } from '@/shared/context/archived-session';
import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import * as $api from '@api/sdk';
import type { DetailedReportDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { ReportOverview } from './ReportOverview';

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

const REPORT: DetailedReportDto = {
  attachments: [],
  attachmentsVisibility: 'VISIBLE',
  comment: '<p>Avis</p>',
  id: 'report-1',
  lockedReason: null,
  nominationFileId: 'file-1',
  screenshots: [],
  sessionId: 'session-1',
  state: 'IN_PROGRESS',
};

const NOMINATION_FILE = {
  auditionDate: null,
  auditionRequired: false,
  auditionRequirement: null,
  auditionTime: null,
  content: {
    dateDeNaissance: null,
    datePriseDeFonctionPosteActuel: null,
    detectedMagistratId: null,
    grade: 'I',
    gradeCible: 'HH',
    historique: null,
    nomMagistrat: 'DURAND Camille',
    observants: [],
    posteActuel: 'Juge',
    posteCible: 'Vice-présidente',
    rang: '1 sur 2',
  },
  isArchived: false,
  missingEvaluation: false,
  priorities: [],
};

const SAVE_DELAY_MS = 2_000;
const NOT_SAVED = "Le rapport sur DURAND Camille n'a pas pu être enregistré";

function mountReport(failingQuery?: () => MockInstance) {
  vi.spyOn($api.reports, 'detailReport').mockResolvedValue({ data: REPORT } as never);
  vi.spyOn($api.sessions, 'detailNominationFile').mockResolvedValue({ data: NOMINATION_FILE } as never);
  vi.spyOn($api.sessions, 'detailsNominationSession').mockResolvedValue({
    data: { id: 'session-1', name: 'Transparence' },
  } as never);
  vi.spyOn($api.members, 'listMemberSessionReports').mockResolvedValue({ data: { items: [] } } as never);
  failingQuery?.().mockRejectedValue(failureWith(500));

  const client = new QueryClient({
    defaultOptions: { mutations: { retryDelay: 1 }, queries: { retry: false } },
  });
  client.setQueryData(authKeys.introspectSession(), { id: 'member-1', role: 'MEMBRE_DU_SIEGE' });
  const router = createMemoryRouter(
    [
      {
        element: <ReportOverview id="report-1" />,
        errorElement: <h1>Erreur inattendue</h1>,
        path: '/rapport',
      },
      { element: <Link to="/rapport">Revenir au rapport</Link>, path: '*' },
    ],
    { initialEntries: ['/rapport'] },
  );

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ArchivedSessionProvider>
            <RouterProvider router={router} />
          </ArchivedSessionProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

async function renderReport() {
  mountReport();

  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
  const editor = await screen.findByRole('textbox', { name: 'Rapport' });
  const leave = async () => {
    await user.click(screen.getByRole('link', { name: 'Retour' }));
    await act(() => vi.advanceTimersByTimeAsync(100));
  };

  return {
    changeStatus: async (label: string) => {
      await user.selectOptions(screen.getByRole('combobox', { name: 'Statut du rapport' }), label);
      await act(() => vi.advanceTimersByTimeAsync(100));
    },
    comeBack: async () => {
      await user.click(screen.getByRole('link', { name: 'Revenir au rapport' }));
      return screen.findByRole('textbox', { name: 'Rapport' });
    },
    editor,
    leave,
    leaveWhileWriting: async (text: string) => {
      await user.type(editor, text);
      await leave();
    },
    notifications: within(screen.getByRole('region', { name: 'Notifications' })),
    type: (text: string) => user.type(editor, text),
    write: async (text: string) => {
      await user.type(editor, text);
      await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS + 100));
    },
  };
}

describe('ReportOverview', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tells the text is saved once the API took it, though the report read again lags behind', async () => {
    vi.spyOn($api.reports, 'updateReport').mockResolvedValue({} as never);
    const { write } = await renderReport();

    await write(' favorable');

    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('never tells the text saved between the last keystroke and its save', async () => {
    vi.spyOn($api.reports, 'updateReport').mockReturnValue(new Promise<never>(() => undefined));
    const { type } = await renderReport();
    await type(' favorable');
    const statuses: string[] = [];
    const observer = new MutationObserver(() => {
      statuses.push(screen.queryByText('Enregistré') ? 'saved' : 'other');
    });
    observer.observe(document.body, { characterData: true, childList: true, subtree: true });

    // outside act, which would render only once its timers are over: each render reaches the page as in a browser
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS + 100);
    observer.disconnect();

    expect(statuses).not.toContain('saved');
    expect(screen.getByText('Enregistrement…')).toBeInTheDocument();
  });

  it('tells under the text and in a message that it is not saved, and sends it again on demand', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { notifications, write } = await renderReport();

    await write(' favorable');

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();

    updateReport.mockClear().mockResolvedValue({} as never);
    await userEvent.click(notifications.getByRole('button', { name: 'Réessayer' }));
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(updateReport).toHaveBeenCalledExactlyOnceWith({
      body: { comment: expect.stringContaining('favorable') },
      path: { reportId: 'report-1' },
    });
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
  });

  it('still tells the text is not saved when coming back to the report', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { comeBack, leaveWhileWriting } = await renderReport();

    await leaveWhileWriting(' favorable');
    await comeBack();

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
  });

  it('still tells the text is not saved when coming back to the report long after', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { comeBack, leave, write } = await renderReport();

    await write(' favorable');
    await leave();
    await act(() => vi.advanceTimersByTimeAsync(60 * 60_000));
    await comeBack();

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
  });

  it('finds the text sent on leaving the report when coming back to it', async () => {
    let savedComment = REPORT.comment;
    vi.spyOn($api.reports, 'updateReport').mockImplementation(async ({ body }) => {
      savedComment = body.comment ?? savedComment;
      return {} as never;
    });
    const { comeBack, leaveWhileWriting } = await renderReport();
    vi.spyOn($api.reports, 'detailReport').mockImplementation(
      async () => ({ data: { ...REPORT, comment: savedComment } }) as never,
    );

    await leaveWhileWriting(' favorable');

    expect(await comeBack()).toHaveTextContent('favorable');
  });

  it.each([
    ['the service is out of reach', failureWith(504)],
    ['the service fails', failureWith(500)],
    ['the request waited past its delay', new DOMException('signal timed out', 'TimeoutError')],
  ])('finds the text on coming back to the report when %s', async (_failure, error) => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(error);
    const { comeBack, leave, write } = await renderReport();

    await write(' favorable');
    await leave();

    expect(await comeBack()).toHaveTextContent('favorable');
  });

  it('still finds the text not saved on coming back to the report a second time', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { comeBack, leave, write } = await renderReport();

    await write(' favorable');
    await leave();
    await comeBack();
    await act(() => vi.advanceTimersByTimeAsync(100));
    await leave();

    expect(await comeBack()).toHaveTextContent('favorable');
  });

  it('still finds the text not saved on coming back to the report long after', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { comeBack, leave, write } = await renderReport();

    await write(' favorable');
    await leave();
    await act(() => vi.advanceTimersByTimeAsync(60 * 60_000));

    expect(await comeBack()).toHaveTextContent('favorable');
  });

  it('tells a report locked meanwhile, and keeps the text on screen to be copied without sending it again', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(403));
    const { editor, notifications, write } = await renderReport();
    vi.spyOn($api.reports, 'detailReport').mockResolvedValue({
      data: { ...REPORT, lockedReason: 'CLOSED_SESSION' },
    } as never);

    await write(' favorable');

    expect(updateReport).toHaveBeenCalledOnce();
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();
    expect(
      notifications.getByText(
        "La session a été archivée ou supprimée entre-temps : le rapport n'est plus modifiable.",
      ),
    ).toBeInTheDocument();
    expect(editor).toHaveAttribute('contenteditable', 'false');
    expect(editor).toHaveTextContent('favorable');
    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('finds the text refused on coming back to the report, told not saved, without a way to send it again', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(400));
    const { comeBack, leave, notifications, write } = await renderReport();

    await write(' favorable');
    expect(notifications.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
    await leave();

    expect(await comeBack()).toHaveTextContent('favorable');
    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('announces that the text could not be saved, once its two retries are over', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(503));
    const { notifications, write } = await renderReport();

    await write(' favorable');

    expect(updateReport).toHaveBeenCalledTimes(3);
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();
    expect(
      notifications.getByText(
        'Le service est momentanément indisponible. Réessayez et prévenez le support si cela persiste (code 503).',
      ),
    ).toBeInTheDocument();
  });

  it('tells a gateway past its delay as the service out of reach', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { notifications, write } = await renderReport();

    await write(' favorable');

    expect(
      notifications.getByText(
        'Le service est momentanément indisponible. Réessayez et prévenez le support si cela persiste (code 504).',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['a refusal', failureWith(400)],
    ['a server error', failureWith(500)],
    ['a request past its delay', new DOMException('signal timed out', 'TimeoutError')],
    ['a request past the delay of the gateway', failureWith(504)],
  ])('announces %s at once, without sending the text again', async (_failure, error) => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(error);
    const { notifications, write } = await renderReport();

    await write(' favorable');

    expect(updateReport).toHaveBeenCalledOnce();
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();
  });

  it('announces a text written offline once its retries are over, instead of waiting for the connection', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(
      new DOMException('Failed to fetch', 'NetworkError'),
    );
    const { notifications, write } = await renderReport();
    onlineManager.setOnline(false);

    await write(' favorable');

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(
      notifications.getByText(
        'La connexion a été interrompue. Réessayez et prévenez le support si cela persiste.',
      ),
    ).toBeInTheDocument();
  });

  it('announces a lasting failure once, until a save goes through', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(503));
    const { notifications, write } = await renderReport();

    await write(' favorable');
    await write(' sans réserve');

    expect(updateReport).toHaveBeenCalledTimes(6);
    expect(notifications.getAllByText(NOT_SAVED)).toHaveLength(1);

    updateReport.mockResolvedValue({} as never);
    await write(' ni condition');

    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
  });

  it('keeps the report on screen, with the text typed, when it cannot be read again after a save', async () => {
    vi.spyOn($api.reports, 'updateReport').mockResolvedValue({} as never);
    const { editor, write } = await renderReport();
    const detailReport = vi.spyOn($api.reports, 'detailReport').mockRejectedValue(failureWith(504));

    await write(' favorable');

    expect(detailReport).toHaveBeenCalled();
    expect(editor).toBeInTheDocument();
    expect(editor).toHaveTextContent('favorable');
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it.each([
    ['report', () => vi.spyOn($api.reports, 'detailReport')],
    ['nomination file', () => vi.spyOn($api.sessions, 'detailNominationFile')],
    ['session', () => vi.spyOn($api.sessions, 'detailsNominationSession')],
  ])('leaves to the error page a %s that fails to load, with nothing to show', async (_, spyOnQuery) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mountReport(spyOnQuery);

    expect(await screen.findByRole('heading', { name: 'Erreur inattendue' })).toBeInTheDocument();
  });

  it('announces the failure of the save made on leaving the report', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(503));
    const { editor, leaveWhileWriting, notifications } = await renderReport();

    await leaveWhileWriting(' favorable');

    expect(editor).not.toBeInTheDocument();
    expect(updateReport).toHaveBeenCalledTimes(3);
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();
  });

  it('sends a later text only once the retries of an earlier one are over', async () => {
    const retried = Promise.withResolvers<never>();
    const updateReport = vi
      .spyOn($api.reports, 'updateReport')
      .mockRejectedValueOnce(failureWith(503))
      .mockReturnValueOnce(retried.promise)
      .mockResolvedValue({} as never);
    const { notifications, write } = await renderReport();

    await write(' favorable');
    await write(' sans réserve');

    expect(updateReport).toHaveBeenCalledTimes(2);
    expect(updateReport).toHaveBeenLastCalledWith(
      expect.objectContaining({ body: { comment: expect.not.stringContaining('sans réserve') } }),
    );

    retried.resolve({} as never);
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(updateReport).toHaveBeenCalledTimes(3);
    expect(updateReport).toHaveBeenLastCalledWith(
      expect.objectContaining({ body: { comment: expect.stringContaining('sans réserve') } }),
    );
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
  });

  it('closes the message of a failure once a later text leaves, so that it cannot send the earlier one after it', async () => {
    const later = Promise.withResolvers<never>();
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { notifications, write } = await renderReport();
    await write(' favorable');
    expect(notifications.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();

    updateReport.mockReturnValue(later.promise);
    await write(' sans réserve');

    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    expect(updateReport).toHaveBeenLastCalledWith(
      expect.objectContaining({ body: { comment: expect.stringContaining('sans réserve') } }),
    );
  });

  it('tells nothing of an earlier text that fails once a later one has left', async () => {
    const earlier = Promise.withResolvers<never>();
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockReturnValueOnce(earlier.promise);
    const { notifications, write } = await renderReport();
    await write(' favorable');

    updateReport.mockReturnValue(new Promise<never>(() => undefined));
    await write(' sans réserve');
    earlier.reject(failureWith(400));
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    expect(screen.getByText('Enregistrement…')).toBeInTheDocument();
  });

  it('leaves a closed session to the handler every request shares', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(401));
    const { notifications, write } = await renderReport();

    await write(' favorable');

    expect(updateReport).toHaveBeenCalled();
    expect(notifications.queryByText(NOT_SAVED)).not.toBeInTheDocument();
  });

  it('still tells the text is not saved once a later status went through', async () => {
    const updateReport = vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { changeStatus, write } = await renderReport();

    await write(' favorable');
    updateReport.mockResolvedValue({} as never);
    await changeStatus('Prêt à soutenir');

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
  });

  it('announces that the status could not be changed', async () => {
    vi.spyOn($api.reports, 'updateReport').mockRejectedValue(failureWith(504));
    const { changeStatus, notifications } = await renderReport();

    await changeStatus('Prêt à soutenir');

    expect(notifications.getByText("Le statut n'a pas pu être changé")).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Statut du rapport' })).toHaveValue('IN_PROGRESS');
  });

  it('shows the status the API holds once two changes in a row failed', async () => {
    const first = Promise.withResolvers<never>();
    const second = Promise.withResolvers<never>();
    vi.spyOn($api.reports, 'updateReport')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const { changeStatus } = await renderReport();

    await changeStatus('Prêt à soutenir');
    await changeStatus('Soutenu');
    first.reject(failureWith(504));
    second.reject(failureWith(504));
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(screen.getByRole('combobox', { name: 'Statut du rapport' })).toHaveValue('IN_PROGRESS');
  });
});
