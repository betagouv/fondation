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
import type { FoundOrdreDuJourPropositions } from '@api/types';

import { OrdreDuJourPropositionsSelectionTable } from './OrdreDuJourPropositionsSelectionTable';

type OrdreDuJourProposition = FoundOrdreDuJourPropositions['items'][number];

function makeOrdreDuJourProposition(
  id: string,
  overrides: Partial<OrdreDuJourProposition> = {},
): OrdreDuJourProposition {
  return {
    id,
    magistrat: { name: 'DURAND Camille' },
    number: 1,
    rapporteurs: [{ id: `rapporteur-${id}` }],
    ...overrides,
  };
}

function mockQueries(ordreDuJour: {
  ineligible: FoundOrdreDuJourPropositions['ineligible'];
  items: OrdreDuJourProposition[];
}) {
  vi.spyOn($api.docs, 'findOrdreDuJourPropositions').mockResolvedValue({
    data: ordreDuJour,
  } as Awaited<ReturnType<typeof $api.docs.findOrdreDuJourPropositions>>);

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
  defaultSelectedPropositionIds?: readonly string[];
  onCancel: () => void;
  onSubmit: (propositionIds: readonly string[]) => void;
}) {
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div ref={setActionsSlot} />
      <OrdreDuJourPropositionsSelectionTable
        actionsSlot={actionsSlot}
        defaultSelectedPropositionIds={props.defaultSelectedPropositionIds}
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

function renderTable(props: { defaultSelectedPropositionIds?: readonly string[] } = {}) {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <NuqsTestingAdapter>
        <QueryClientProvider client={client}>
          <ToastProvider>
            <TableUnderTest
              defaultSelectedPropositionIds={props.defaultSelectedPropositionIds}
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

describe('OrdreDuJourPropositionsSelectionTable', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should select nothing when no proposition is already part of an ordre du jour', async () => {
    mockQueries({
      ineligible: [],
      items: [makeOrdreDuJourProposition('proposition-1'), makeOrdreDuJourProposition('proposition-2')],
    });

    renderTable();

    expect(await screen.findByText('Aucune proposition sélectionnée')).toBeVisible();
  });

  it('should preselect the propositions of the ordre du jour but never one that cannot join it', async () => {
    mockQueries({
      ineligible: [{ id: 'proposition-2', reason: 'RESTITUE' }],
      items: [makeOrdreDuJourProposition('proposition-1'), makeOrdreDuJourProposition('proposition-2')],
    });

    renderTable({ defaultSelectedPropositionIds: ['proposition-1', 'proposition-2'] });

    expect(await screen.findByText('1 proposition sélectionnée sur 2')).toBeVisible();
  });

  it('should leave the propositions that cannot join an ordre du jour out of a global selection', async () => {
    mockQueries({
      ineligible: [{ id: 'proposition-2', reason: 'RESTITUE' }],
      items: [makeOrdreDuJourProposition('proposition-1'), makeOrdreDuJourProposition('proposition-2')],
    });

    renderTable();
    await selectAllEligible();

    expect(await screen.findByText('1 proposition sélectionnée sur 2')).toBeVisible();
  });

  it('should select every eligible proposition at once', async () => {
    mockQueries({
      ineligible: [],
      items: [makeOrdreDuJourProposition('proposition-1'), makeOrdreDuJourProposition('proposition-2')],
    });

    renderTable();
    await selectAllEligible();

    expect(await screen.findByText('2 propositions sélectionnées sur 2')).toBeVisible();
  });

  it('should refuse any selection when the eligible propositions cannot be loaded', async () => {
    vi.spyOn($api.docs, 'findOrdreDuJourPropositions').mockRejectedValue(new Error('unreachable'));
    vi.spyOn($api.sessions, 'listNominationFiles').mockResolvedValue({
      data: { items: [makeSessionNominationFile({ id: 'proposition-1' })], totalCount: 1 },
    } as Awaited<ReturnType<typeof $api.sessions.listNominationFiles>>);

    renderTable();

    expect(await screen.findByText('Impossible de savoir quelles propositions sont éligibles')).toBeVisible();
    expect(screen.getByText('Aucune proposition sélectionnée')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  });

  it('should submit the selected propositions', async () => {
    mockQueries({ ineligible: [], items: [makeOrdreDuJourProposition('proposition-1')] });

    const { onSubmit } = renderTable();

    await selectAllEligible();
    await userEvent.click(await screen.findByRole('button', { name: 'Continuer' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(['proposition-1']));
  });
});
