import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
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
  number: number | null;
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
  const queryClient = new QueryClient();
  // a new element each time, or a rerender would leave the table as it is
  const tree = () => (
    <MemoryRouter>
      <NuqsTestingAdapter hasMemory searchParams={searchParams}>
        <QueryClientProvider client={queryClient}>
          <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
            <ToastProvider>
              <ConfirmModalProvider>
                <TableWithSlots />
              </ConfirmModalProvider>
            </ToastProvider>
          </IntlProvider>
        </QueryClientProvider>
      </NuqsTestingAdapter>
    </MemoryRouter>
  );
  const { rerender } = render(tree());

  return { rerender: () => rerender(tree()) };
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
      screen.getByRole('textbox', { name: /Commentaire sur la suite donnée à ces 3 observations/ }),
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
    listed.items[0] = {
      ...listed.items[0]!,
      nominationFile: { ...listed.items[0]!.nominationFile, number: null },
    };
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    await chooseFollowUp('Aucune suite');

    const summary = within(await screen.findByRole('dialog', { name: 'Qualifier les observations' }));
    // the second one has no suite to take back
    expect(summary.getByText(/Vous retirez la suite/)).toHaveTextContent(
      "Vous retirez la suite d'une observation.",
    );
    expect(summary.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'DAUBENTON Lucien, dossier sans numéro : Signalement, commentaire supprimé',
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

  it('should empty the selection once a filter changes', async () => {
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    await userEvent.click(screen.getByRole('button', { name: /Suite\(s\)/ }));
    await userEvent.click(screen.getByLabelText('Signalement'));

    expect(screen.queryByText(/sélectionnée/)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' })).not.toBeChecked();
  });

  it('should empty the selection and give the focus back to the table once the suite is saved', async () => {
    followUpOnObservations.mockImplementation((_body, { onSuccess }: { onSuccess: () => void }) =>
      onSuccess(),
    );
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    await chooseFollowUp('Aucune suite');
    await userEvent.click(await screen.findByRole('button', { name: 'Qualifier 1 observation' }));

    await waitFor(() => expect(screen.queryByText(/sélectionnée/)).not.toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: 'Sélectionner toutes les lignes' })).toHaveFocus();
  });

  it('should keep the selection and say nothing changed when the suite could not be saved', async () => {
    followUpOnObservations.mockImplementation((_body, { onError }: { onError: () => void }) => onError());
    renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    await chooseFollowUp('Aucune suite');
    await userEvent.click(await screen.findByRole('button', { name: 'Qualifier 1 observation' }));

    expect(await screen.findByText('La qualification des observations a échoué')).toBeInTheDocument();
    expect(screen.getByText('1 observation sélectionnée sur 3')).toBeInTheDocument();
  });

  it('should drop from the selection an observation that can no longer be followed up', async () => {
    const { rerender } = renderTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 2' }));
    listed.items = listed.items.map((item) => (item.id === 'a' ? { ...item, canFollowUp: false } : item));
    rerender();

    expect(screen.getByText('1 observation sélectionnée sur 3')).toBeInTheDocument();
  });

  it('should offer no selection in a session where no observation can be followed up', () => {
    listed.items = listed.items.map((item) => ({ ...item, canFollowUp: false }));
    renderTable();

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
