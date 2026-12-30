import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import * as $api from '@api/sdk';

import { MissingEvaluation } from './MissingEvaluation';

const SESSION_ID = 'session-1';
const LABEL = 'Évaluation manquante dans le dossier administratif LOLFI';

function renderMissingEvaluation(
  options: {
    canUpdate?: boolean;
    editable?: boolean;
    missingEvaluation?: boolean;
  } = {},
) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });

  const proposition = makeSessionProposition({
    canUpdate: options.canUpdate ?? true,
    missingEvaluation: options.missingEvaluation ?? false,
  });

  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <MissingEvaluation
          editable={options.editable ?? true}
          proposition={proposition}
          sessionId={SESSION_ID}
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('MissingEvaluation visibility', () => {
  it('shows an editable toggle on an updatable proposition', () => {
    renderMissingEvaluation();

    expect(screen.getByRole('checkbox', { name: LABEL })).toBeEnabled();
    expect(screen.getByText('Non')).toBeVisible();
  });

  it('disables the toggle when the proposition cannot be updated', () => {
    renderMissingEvaluation({ canUpdate: false, missingEvaluation: true });

    expect(screen.getByRole('checkbox', { name: LABEL })).toBeDisabled();
    expect(screen.getByText('Oui')).toBeVisible();
  });

  it('renders the banner without a toggle outside the secrétariat général', () => {
    renderMissingEvaluation({ editable: false, missingEvaluation: true });

    expect(screen.getByText(LABEL)).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('renders nothing when the proposition cannot be updated and is not flagged', () => {
    renderMissingEvaluation({ canUpdate: false, missingEvaluation: false });

    expect(screen.queryByText(LABEL)).not.toBeInTheDocument();
  });
});

describe('MissingEvaluation edition', () => {
  afterEach(() => vi.restoreAllMocks());

  it('flags the missing evaluation when toggled on', async () => {
    const update = vi
      .spyOn($api.sessions, 'updatePropositionMissingEvaluation')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.sessions.updatePropositionMissingEvaluation>>);
    const user = userEvent.setup();
    renderMissingEvaluation();

    await user.click(screen.getByRole('checkbox', { name: LABEL }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { sessionId: SESSION_ID, propositionId: 'proposition' },
        body: { missingEvaluation: true },
      }),
    );
  });

  it('clears the missing evaluation when toggled off', async () => {
    const update = vi
      .spyOn($api.sessions, 'updatePropositionMissingEvaluation')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.sessions.updatePropositionMissingEvaluation>>);
    const user = userEvent.setup();
    renderMissingEvaluation({ missingEvaluation: true });

    await user.click(screen.getByRole('checkbox', { name: LABEL }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { sessionId: SESSION_ID, propositionId: 'proposition' },
        body: { missingEvaluation: false },
      }),
    );
  });
});
