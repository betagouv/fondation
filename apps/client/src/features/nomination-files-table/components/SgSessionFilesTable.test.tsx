import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import * as $api from '@api/sdk';
import type { SessionNominationFileLockedReason } from '@queries/nomination-sessions.queries';

import { SgSessionFilesTable } from './SgSessionFilesTable';

function listFiles(lockedReason: SessionNominationFileLockedReason) {
  vi.spyOn($api.sessions, 'listNominationFiles').mockResolvedValue({
    data: {
      items: [
        makeSessionNominationFile({
          canUpdate: lockedReason === null,
          content: { lockedReason, nomMagistrat: 'BOURDIEU Pierre' },
          id: 'file-1',
        }),
        makeSessionNominationFile({ content: { nomMagistrat: 'HARENDT Anna' }, id: 'file-2' }),
      ],
      totalCount: 2,
    },
  } as Awaited<ReturnType<typeof $api.sessions.listNominationFiles>>);
}

function renderTable() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <MemoryRouter>
        <NuqsTestingAdapter>
          <QueryClientProvider client={client}>
            <ToastProvider>
              <ConfirmModalProvider>
                <SgSessionFilesTable
                  formation="SIEGE"
                  headerSlot={document.body}
                  outcomes={makeSessionOutcomes('SIEGE')}
                  scrollsWithPage
                  sessionId="session-1"
                />
              </ConfirmModalProvider>
            </ToastProvider>
          </QueryClientProvider>
        </NuqsTestingAdapter>
      </MemoryRouter>
    </IntlProvider>,
  );

  return { reload: () => client.invalidateQueries() };
}

describe('SgSessionFilesTable', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should offer only the observation on a selection holding a frozen file', async () => {
    listFiles('REPORTED');
    renderTable();

    await userEvent.click(await screen.findByRole('checkbox', { name: /^Ligne 1 : / }));

    expect(screen.getByText('1 proposition sélectionnée sur 2')).toBeVisible();
    expect(screen.getByRole('button', { name: /Définir une priorité/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ajouter une observation' })).toBeEnabled();
    expect(screen.getByText(/seule une observation peut leur être ajoutée/)).toBeVisible();
  });

  it('should keep in the selection a file frozen since it was checked', async () => {
    listFiles(null);
    const { reload } = renderTable();

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    listFiles('REPORTED');
    await reload();

    expect(await screen.findByRole('checkbox', { name: /^Ligne 1 : / })).toBeChecked();
    expect(screen.getByRole('button', { name: /Définir une priorité/ })).toBeDisabled();
  });
});
