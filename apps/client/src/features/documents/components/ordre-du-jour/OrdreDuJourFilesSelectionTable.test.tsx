import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ToastProvider } from '@/shared/ui/toast';
import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import * as $api from '@api/sdk';
import type { FoundOrdreDuJourNominationFiles } from '@api/types';

import { OrdreDuJourFilesSelectionTable } from './OrdreDuJourFilesSelectionTable';

type OrdreDuJourFile = FoundOrdreDuJourNominationFiles['items'][number];

function makeOrdreDuJourFile(id: string, overrides: Partial<OrdreDuJourFile> = {}): OrdreDuJourFile {
  return {
    id,
    magistrat: { name: 'DURAND Camille' },
    number: 1,
    rapporteurs: [{ id: `rapporteur-${id}` }],
    ...overrides,
  };
}

function mockQueries(ordreDuJour: {
  ineligible: FoundOrdreDuJourNominationFiles['ineligible'];
  items: OrdreDuJourFile[];
}) {
  vi.spyOn($api.docs, 'findOrdreDuJourNominationFiles').mockResolvedValue({
    data: ordreDuJour,
  } as Awaited<ReturnType<typeof $api.docs.findOrdreDuJourNominationFiles>>);

  vi.spyOn($api.sessions, 'listNominationFiles').mockResolvedValue({
    data: {
      items: ordreDuJour.items.map(({ id }) =>
        makeSessionNominationFile({ content: { nomMagistrat: `Magistrat ${id}` }, id }),
      ),
      totalCount: ordreDuJour.items.length,
    },
  } as Awaited<ReturnType<typeof $api.sessions.listNominationFiles>>);
}

function TableUnderTest(props: {
  defaultSelectedFileIds?: readonly string[];
  onCancel: () => void;
  onSubmit: (fileIds: readonly string[]) => void;
}) {
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div ref={setActionsSlot} />
      <OrdreDuJourFilesSelectionTable
        actionsSlot={actionsSlot}
        defaultSelectedFileIds={props.defaultSelectedFileIds}
        formation="SIEGE"
        onCancel={props.onCancel}
        onSubmit={props.onSubmit}
        outcomes={makeSessionOutcomes('SIEGE')}
        renderSubmitLabel={() => 'Continuer'}
        sessionId="session-1"
      />
    </>
  );
}

function renderTable(props: { defaultSelectedFileIds?: readonly string[] } = {}) {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <NuqsTestingAdapter>
        <QueryClientProvider client={client}>
          <ToastProvider>
            <TableUnderTest
              defaultSelectedFileIds={props.defaultSelectedFileIds}
              onCancel={onCancel}
              onSubmit={onSubmit}
            />
          </ToastProvider>
        </QueryClientProvider>
      </NuqsTestingAdapter>
    </IntlProvider>,
  );

  return { onCancel, onSubmit };
}

const selectAllCheckbox = () =>
  screen.getByRole('checkbox', { name: 'Sélectionner toutes les propositions éligibles' });

async function selectAllEligible() {
  await waitFor(() => expect(selectAllCheckbox()).toBeEnabled());

  await userEvent.click(selectAllCheckbox());
}

describe('OrdreDuJourFilesSelectionTable', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should select nothing when no file is already part of an ordre du jour', async () => {
    mockQueries({
      ineligible: [],
      items: [makeOrdreDuJourFile('dossier-1'), makeOrdreDuJourFile('dossier-2')],
    });

    renderTable();

    expect(await screen.findByText('Aucune proposition sélectionnée')).toBeVisible();
  });

  it('should preselect the files of the ordre du jour but never one that cannot join it', async () => {
    mockQueries({
      ineligible: [{ id: 'dossier-2', reason: 'RESTITUE' }],
      items: [makeOrdreDuJourFile('dossier-1'), makeOrdreDuJourFile('dossier-2')],
    });

    renderTable({ defaultSelectedFileIds: ['dossier-1', 'dossier-2'] });

    expect(await screen.findByText('1 proposition sélectionnée sur 2')).toBeVisible();
  });

  it('should leave the files that cannot join an ordre du jour out of a global selection', async () => {
    mockQueries({
      ineligible: [{ id: 'dossier-2', reason: 'RESTITUE' }],
      items: [makeOrdreDuJourFile('dossier-1'), makeOrdreDuJourFile('dossier-2')],
    });

    renderTable();
    await selectAllEligible();

    expect(await screen.findByText('1 proposition sélectionnée sur 2')).toBeVisible();
  });

  it('should select every eligible file at once', async () => {
    mockQueries({
      ineligible: [],
      items: [makeOrdreDuJourFile('dossier-1'), makeOrdreDuJourFile('dossier-2')],
    });

    renderTable();
    await selectAllEligible();

    expect(await screen.findByText('2 propositions sélectionnées sur 2')).toBeVisible();
  });

  it('should refuse any selection when the eligible files cannot be loaded', async () => {
    vi.spyOn($api.docs, 'findOrdreDuJourNominationFiles').mockRejectedValue(new Error('unreachable'));
    vi.spyOn($api.sessions, 'listNominationFiles').mockResolvedValue({
      data: { items: [makeSessionNominationFile({ id: 'dossier-1' })], totalCount: 1 },
    } as Awaited<ReturnType<typeof $api.sessions.listNominationFiles>>);

    renderTable();

    expect(await screen.findByText('Impossible de savoir quelles propositions sont éligibles')).toBeVisible();
    expect(screen.getByText('Aucune proposition sélectionnée')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  });

  it('should submit the selected files', async () => {
    mockQueries({ ineligible: [], items: [makeOrdreDuJourFile('dossier-1')] });

    const { onSubmit } = renderTable();

    await selectAllEligible();
    await userEvent.click(await screen.findByRole('button', { name: 'Continuer' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(['dossier-1']));
  });
});
