import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import type { SessionObservation } from '@queries/observations.queries';

import { SessionObservationsTable } from './SessionObservationsTable';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

const listed = vi.hoisted(() => ({ items: [] as SessionObservation[] }));
const followUpOnObservations = vi.hoisted(() => vi.fn());

vi.mock('@queries/observations.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useFollowUpOnObservationsMutation: () => ({ isPending: false, mutate: followUpOnObservations }),
  useInfiniteSessionObservationsQuery: () => ({
    data: { items: listed.items, totalCount: listed.items.length },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  }),
}));

function observation(props: {
  canFollowUp?: boolean;
  followUp?: SessionObservation['followUp'];
  followUpComment?: string | null;
  id: string;
  number: number;
  observant: string;
}): SessionObservation {
  return {
    canFollowUp: props.canFollowUp ?? true,
    dateReception: { day: 2, month: 5, year: 2026 },
    followUp: props.followUp ?? null,
    followUpComment: props.followUpComment ?? null,
    id: props.id,
    nominationFile: {
      id: `file-${props.id}`,
      magistrat: { currentPosition: null, grade: null, id: null, name: 'CORVISART Blanche' },
      number: props.number,
      targeted: { grade: null, position: null },
    },
    observant: { currentPosition: null, id: `observant-${props.observant}`, name: props.observant },
  };
}

// the bulk actions go to the header of the page, as there
function TableWithSlots() {
  const [headerSlot, setHeaderSlot] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div data-testid="header" ref={setHeaderSlot} />
      <SessionObservationsTable
        filtersSlot={null}
        headerSlot={headerSlot}
        onSelectingChange={vi.fn()}
        sessionId="session-id"
        toolbarSlot={null}
      />
    </>
  );
}

function renderTable(searchParams = '') {
  render(
    <MemoryRouter>
      <NuqsTestingAdapter hasMemory searchParams={searchParams}>
        <QueryClientProvider client={new QueryClient()}>
          <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
            <ToastProvider>
              <ConfirmModalProvider>
                <TableWithSlots />
              </ConfirmModalProvider>
            </ToastProvider>
          </IntlProvider>
        </QueryClientProvider>
      </NuqsTestingAdapter>
    </MemoryRouter>,
  );
}

async function chooseFollowUp(name: string) {
  const header = within(screen.getByTestId('header'));
  await userEvent.click(header.getByRole('button', { name: /^Choisir une suite/ }));
  await userEvent.click(header.getByRole('option', { name }));
}

describe('SessionObservationsTable', () => {
  beforeEach(() => {
    followUpOnObservations.mockReset();
    listed.items = [
      observation({
        followUp: 'ALERT',
        followUpComment: 'Propos à vérifier',
        id: 'a',
        number: 12,
        observant: 'DAUBENTON Lucien',
      }),
      observation({ id: 'b', number: 13, observant: 'FOURCROY Antoine' }),
      observation({
        followUp: 'INTERESTING',
        followUpComment: 'Demande une mutation',
        id: 'c',
        number: 14,
        observant: 'FOURCROY Antoine',
      }),
    ];
  });

  it('should give one suite to the checked observations, naming those whose suite it replaces', async () => {
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner toutes les lignes' }));
    expect(screen.getByText('3 observations sélectionnées sur 3')).toBeInTheDocument();
    await chooseFollowUp("Digne d'intérêt");
    await userEvent.type(
      screen.getByRole('textbox', { name: /Commentaire sur la suite/ }),
      'Demande une mutation',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }));

    const summary = within(await screen.findByRole('dialog', { name: 'Qualifier les observations' }));
    expect(summary.getByText(/Vous donnez la suite/)).toHaveTextContent(
      "Vous donnez la suite Digne d'intérêt à 3 observations.",
    );
    // the third one keeps the same suite and the same comment: nothing of it is replaced
    expect(summary.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'DAUBENTON Lucien, dossier n° 12 : Signalement, commentaire remplacé',
    ]);
    await userEvent.click(summary.getByRole('button', { name: 'Qualifier 3 observations' }));

    expect(followUpOnObservations).toHaveBeenCalledWith(
      { comment: 'Demande une mutation', followUp: 'INTERESTING', observationIds: ['a', 'b', 'c'] },
      expect.anything(),
    );
  });

  it('should take the suite back from the checked observations', async () => {
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    await chooseFollowUp('Aucune suite');

    const summary = within(await screen.findByRole('dialog', { name: 'Qualifier les observations' }));
    expect(summary.getByText(/Vous retirez la suite/)).toHaveTextContent(
      'Vous retirez la suite de 2 observations.',
    );
    expect(summary.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'DAUBENTON Lucien, dossier n° 12 : Signalement, commentaire remplacé',
    ]);
    await userEvent.click(summary.getByRole('button', { name: 'Qualifier 2 observations' }));

    expect(followUpOnObservations).toHaveBeenCalledWith(
      { comment: null, followUp: null, observationIds: ['a', 'b'] },
      expect.anything(),
    );
  });

  it('should empty the selection once the search changes', async () => {
    renderTable('?q=FOURCROY');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    expect(screen.getByText('1 observation sélectionnée sur 3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(screen.queryByText(/sélectionnée/)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' })).not.toBeChecked();
  });

  it('should offer no selection in a session where no observation can be followed up', () => {
    listed.items = listed.items.map((item) => ({ ...item, canFollowUp: false }));
    renderTable();

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
