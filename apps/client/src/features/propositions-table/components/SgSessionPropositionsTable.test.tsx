import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { makeSessionIssues } from '@/test-utils/factories/session-issues.factory';
import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import * as $api from '@api/sdk';
import type { SessionPropositionLockedReason } from '@queries/sessions.queries';

import { SgSessionPropositionsTable } from './SgSessionPropositionsTable';

function listPropositions(lockedReason: SessionPropositionLockedReason) {
  vi.spyOn($api.sessions, 'listPropositions').mockResolvedValue({
    data: {
      items: [
        makeSessionProposition({
          canUpdate: lockedReason === null,
          content: { lockedReason, nomMagistrat: 'BOURDIEU Pierre' },
          id: 'proposition-1',
        }),
        makeSessionProposition({ content: { nomMagistrat: 'HARENDT Anna' }, id: 'proposition-2' }),
      ],
      totalCount: 2,
    },
  } as Awaited<ReturnType<typeof $api.sessions.listPropositions>>);
}

function renderTable() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <DataMemoryRouter>
        <NuqsTestingAdapter>
          <QueryClientProvider client={client}>
            <ToastProvider>
              <ConfirmModalProvider>
                <SgSessionPropositionsTable
                  formation="SIEGE"
                  headerSlot={document.body}
                  issues={makeSessionIssues('SIEGE')}
                  scrollsWithPage
                  sessionId="session-1"
                />
              </ConfirmModalProvider>
            </ToastProvider>
          </QueryClientProvider>
        </NuqsTestingAdapter>
      </DataMemoryRouter>
    </IntlProvider>,
  );

  return { reload: () => client.invalidateQueries() };
}

describe('SgSessionPropositionsTable', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should offer only the observation on a selection holding a frozen proposition', async () => {
    listPropositions('RESTITUE');
    renderTable();

    await userEvent.click(await screen.findByRole('checkbox', { name: /^Ligne 1 : / }));

    expect(screen.getByText('1 proposition sélectionnée sur 2')).toBeVisible();
    expect(screen.getByRole('button', { name: /Définir une priorité/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ajouter une observation' })).toBeEnabled();
    expect(screen.getByText(/seule une observation peut leur être ajoutée/)).toBeVisible();
  });

  it('should keep in the selection a proposition frozen since it was checked', async () => {
    listPropositions(null);
    const { reload } = renderTable();

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    listPropositions('RESTITUE');
    await reload();

    expect(await screen.findByRole('checkbox', { name: /^Ligne 1 : / })).toBeChecked();
    expect(screen.getByRole('button', { name: /Définir une priorité/ })).toBeDisabled();
  });
});
