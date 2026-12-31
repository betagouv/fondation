import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ArchivedSessionProvider } from '@/shared/context/archived-session';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import { getObservationDetailsPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { GetObservationDetailsResponseDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { ObservationDetailsPage } from './ObservationDetailsPage';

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

const OBSERVATION: GetObservationDetailsResponseDto = {
  attachments: [],
  canComment: true,
  canEdit: false,
  canManageAttachments: false,
  description: 'Demande que son ancienneté soit prise en compte.',
  followUp: null,
  followUpComment: null,
  id: 'observation-1',
  isArchived: false,
  membreComment: null,
  observant: {
    audition: null,
    auditionScheduling: 'NOT_IN_PROGRESS',
    biography: null,
    externalUrl: 'https://lolfi.example.fr/magistrat/2',
    id: 'magistrat-2',
    name: 'LEROY Paul',
  },
  observedMagistrat: { detectedMagistratId: null, name: 'DURAND Camille', proposedPoste: null },
  receptionDate: { day: 10, month: 3, year: 2026 },
  relatedPropositions: [],
};

const PATH = getObservationDetailsPath({
  context: 'membre',
  observationId: 'observation-1',
  propositionId: 'proposition-1',
  sessionId: 'session-1',
});
const SAVE_DELAY_MS = 2_000;
const NOT_SAVED = "Le commentaire sur l'observation de LEROY Paul n'a pas pu être enregistré";

function mountObservation() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retryDelay: 1 }, queries: { retry: false } },
  });
  client.setQueryData(authKeys.introspectSession(), { id: 'membre-1', role: 'MEMBRE_DU_SIEGE' });
  const router = createMemoryRouter(
    [
      {
        element: <ObservationDetailsPage />,
        errorElement: <h1>Erreur inattendue</h1>,
        path: ROUTE_PATHS.TRANSPARENCES.OBSERVATION_DETAILS,
      },
      { element: <Link to={PATH}>Revenir à l'observation</Link>, path: '*' },
    ],
    { initialEntries: [PATH] },
  );

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <ArchivedSessionProvider>
              <RouterProvider router={router} />
            </ArchivedSessionProvider>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

async function renderObservation() {
  vi.spyOn($api.observations, 'getObservationDetails').mockResolvedValue({ data: OBSERVATION } as never);
  mountObservation();

  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
  const editor = await screen.findByRole('textbox', { name: 'Mon commentaire' });
  const leave = async () => {
    await user.click(screen.getByRole('link', { name: 'Retour' }));
    await act(() => vi.advanceTimersByTimeAsync(100));
  };

  return {
    comeBack: async () => {
      await user.click(screen.getByRole('link', { name: "Revenir à l'observation" }));
      return screen.findByRole('textbox', { name: 'Mon commentaire' });
    },
    editor,
    leave,
    notifications: within(screen.getByRole('region', { name: 'Notifications' })),
    write: async (text: string) => {
      await user.type(editor, text);
      await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS + 100));
    },
  };
}

describe('ObservationDetailsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tells the comment is saved once the API took it', async () => {
    vi.spyOn($api.observations, 'writeMembreComment').mockResolvedValue({} as never);
    const { write } = await renderObservation();

    await write('Argument recevable');

    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('finds the comment written on coming back to the observation', async () => {
    let savedComment = '';
    vi.spyOn($api.observations, 'writeMembreComment').mockImplementation(async ({ body }) => {
      savedComment = body.comment;
      return {} as never;
    });
    const { comeBack, leave, write } = await renderObservation();
    vi.spyOn($api.observations, 'getObservationDetails').mockImplementation(
      async () =>
        ({
          data: {
            ...OBSERVATION,
            membreComment: { comment: savedComment, screenshots: [], visibility: 'VISIBLE' },
          },
        }) as never,
    );

    await write('Argument recevable');
    await leave();

    expect(await comeBack()).toHaveTextContent('Argument recevable');
  });

  it('tells under the comment and in a message that it is not saved, and sends it again on demand', async () => {
    const writeMembreComment = vi
      .spyOn($api.observations, 'writeMembreComment')
      .mockRejectedValue(failureWith(500));
    const { notifications, write } = await renderObservation();

    await write('Argument recevable');

    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(notifications.getByText(NOT_SAVED)).toBeInTheDocument();

    writeMembreComment.mockClear().mockResolvedValue({} as never);
    await userEvent.click(notifications.getByRole('button', { name: 'Réessayer' }));
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(writeMembreComment).toHaveBeenCalledExactlyOnceWith({
      body: { comment: expect.stringContaining('Argument recevable') },
      path: { observationId: 'observation-1', propositionId: 'proposition-1', sessionId: 'session-1' },
    });
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('explains a first comment refused, and keeps it on screen to be copied without offering to send it again', async () => {
    vi.spyOn($api.observations, 'writeMembreComment').mockRejectedValue(failureWith(403));
    const { notifications, write } = await renderObservation();
    vi.spyOn($api.observations, 'getObservationDetails').mockResolvedValue({
      data: { ...OBSERVATION, canComment: false, membreComment: null },
    } as never);

    await write('Argument recevable');

    const editor = screen.getByRole('textbox', { name: 'Mon commentaire' });
    expect(editor).toHaveTextContent('Argument recevable');
    expect(editor).toHaveAttribute('contenteditable', 'false');
    expect(screen.getByText('Non enregistré')).toBeInTheDocument();
    expect(
      notifications.getByText(
        "La session a été archivée ou supprimée entre-temps, ou vous n'êtes plus rapporteur de ce dossier : le commentaire n'est plus modifiable.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('keeps the observation on screen, with the comment written, when reading it again fails', async () => {
    vi.spyOn($api.observations, 'writeMembreComment').mockResolvedValue({} as never);
    const { editor, write } = await renderObservation();
    vi.spyOn($api.observations, 'getObservationDetails').mockRejectedValue(failureWith(504));

    await write('Argument recevable');

    expect(editor).toBeInTheDocument();
    expect(editor).toHaveTextContent('Argument recevable');
  });

  it('leaves to the error page an observation that fails to load, with nothing to show', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn($api.observations, 'getObservationDetails').mockRejectedValue(failureWith(500));
    mountObservation();

    expect(await screen.findByRole('heading', { name: 'Erreur inattendue' })).toBeInTheDocument();
  });

  it('leaves an observation removed meanwhile', async () => {
    vi.spyOn($api.observations, 'writeMembreComment').mockResolvedValue({} as never);
    const { write } = await renderObservation();
    vi.spyOn($api.observations, 'getObservationDetails').mockRejectedValue(failureWith(404));

    await write('Argument recevable');

    expect(screen.getByRole('link', { name: "Revenir à l'observation" })).toBeInTheDocument();
  });
});
