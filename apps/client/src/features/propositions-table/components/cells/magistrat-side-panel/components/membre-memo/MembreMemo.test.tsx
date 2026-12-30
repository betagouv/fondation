import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArchivedSessionContext } from '@/shared/context/archived-session';
import * as $api from '@api/sdk';
import { authKeys } from '@queries/auth.queries';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { MembreMemo } from './MembreMemo';

const MEMBRE = { id: 'membre-1', firstName: 'Jean', lastName: 'Petit', role: 'MEMBRE_DU_SIEGE' };

function renderMemo(options: { isArchived?: boolean; memo?: SessionProposition['memo'] } = {}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  client.setQueryData(authKeys.introspectSession(), MEMBRE);

  function Wrapper(props: { children: ReactNode }) {
    return (
      <IntlProvider defaultLocale="fr" locale="fr">
        <QueryClientProvider client={client}>
          <ArchivedSessionContext value={{ isArchived: options.isArchived ?? false, setIsArchived: vi.fn() }}>
            {props.children}
          </ArchivedSessionContext>
        </QueryClientProvider>
      </IntlProvider>
    );
  }

  return render(
    <Wrapper>
      <MembreMemo
        memo={options.memo === undefined ? { value: null, visibility: 'VISIBLE' } : options.memo}
        propositionId="proposition-1"
        sessionId="session-1"
      />
    </Wrapper>,
  );
}

describe('MembreMemo', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders nothing on a proposition where the user keeps no notes', () => {
    renderMemo({ memo: null });

    expect(screen.queryByText('Mes notes')).not.toBeInTheDocument();
  });

  it('saves the typed memo on Valider', async () => {
    const write = vi
      .spyOn($api.membres, 'writePropositionMembreMemo')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.membres.writePropositionMembreMemo>>);
    const user = userEvent.setup();
    renderMemo();

    await user.type(screen.getByRole('textbox'), 'Idée à garder');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    expect(write).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { userId: MEMBRE.id, sessionId: 'session-1', propositionId: 'proposition-1' },
        body: { memo: 'Idée à garder' },
      }),
    );
  });

  it('shows the memo read-only on an archived session', () => {
    renderMemo({ isArchived: true, memo: { value: 'Note figée', visibility: 'VISIBLE' } });

    expect(screen.getByText('Note figée')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
  });

  it('shows the admin impersonating the membre that their notes are private', () => {
    renderMemo({ memo: { visibility: 'PRIVATE' } });

    expect(screen.getByText('Contenu privé')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
