import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ProcesVerbalContext } from '@/features/documents/context/ProcesVerbalContext';
import type { ProcesVerbalContextType } from '@/features/documents/context/ProcesVerbalContext.types';
import type { FoundOrdresDuJourDto } from '@api/types';

import { ProcesVerbalForm } from './ProcesVerbalForm';

type NoticeDeRestitution = FoundOrdresDuJourDto['items'][number]['noticeDeRestitution'];

const mocks = vi.hoisted(() => ({
  ordresDuJour: { data: undefined as FoundOrdresDuJourDto | undefined, isFetchedAfterMount: false },
}));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useListOrdresDuJourForNewProcesVerbalQuery: () => mocks.ordresDuJour,
  useListSecretairesDeSeanceQuery: () => ({ data: { items: [] }, isFetching: false }),
}));
vi.mock('@/features/documents/components/AbsentMembreSelector', () => ({ AbsentMembreSelector: () => null }));
vi.mock('@/features/documents/components/PresidentDeSeanceSelector', () => ({
  PresidentDeSeanceSelector: () => null,
}));
vi.mock('@/features/documents/components/RepresentantDsjSelector', () => ({
  RepresentantDsjSelector: () => null,
}));

function ordreDuJourList(noticeDeRestitution: NoticeDeRestitution): FoundOrdresDuJourDto {
  return {
    items: [
      {
        createdAt: '2026-03-01T09:00:00.000Z',
        createdBy: null,
        date: { day: 1, month: 3, year: 2026 },
        draftNoticesDeRestitution: [],
        formation: 'PARQUET',
        id: 'ordreDuJour-1',
        noticeDeRestitution,
        presidentDeSeance: { firstName: 'Anne', id: 'presidentDeSeance-1', lastName: 'Martin' },
        procesVerbalId: null,
        session: {
          comment: null,
          date: { day: 1, month: 2, year: 2026 },
          id: 'session-1',
          name: 'Transparence PR',
          typeDeSaisine: 'TRANSPARENCE_GDS',
        },
        sessionMeetingDate: { day: 12, month: 3, year: 2026 },
        validatedAt: '2026-03-02T09:00:00.000Z',
        validatedBy: null,
      },
    ],
  };
}

const EXISTING_PROCES_VERBAL: ProcesVerbalContextType['procesVerbal'] = {
  hasRenunciation: true,
  membreIds: [],
  ordreDuJourId: 'ordreDuJour-1',
  presidentDeSeanceId: '0f8a3f3e-2d6b-4c1a-9f1e-6a7b8c9d0e11',
  representantDsjId: '12',
  secretaireDeSeanceId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  sessionMeetingDate: { day: 12, month: 3, year: 2026 },
  sessionMeetingEndingTime: { hours: 12, minutes: 15, seconds: 0 },
  sessionMeetingStartingTime: { hours: 10, minutes: 30, seconds: 0 },
};

function ProcesVerbalFormTree(
  props: Pick<
    Partial<ProcesVerbalContextType>,
    'changedSinceValidation' | 'procesVerbal' | 'procesVerbalId'
  > & { requestedOrdreDuJourId?: string | null } = {},
) {
  const { requestedOrdreDuJourId = 'ordreDuJour-1' } = props;
  return (
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter
        initialEntries={[
          { pathname: '/', state: requestedOrdreDuJourId ? { ordreDuJourId: requestedOrdreDuJourId } : null },
        ]}
      >
        <ProcesVerbalContext
          value={{
            cancel: vi.fn(),
            changedSinceValidation: props.changedSinceValidation ?? [],
            isSubmitting: false,
            procesVerbal: props.procesVerbal ?? null,
            procesVerbalId: props.procesVerbalId ?? null,
            recordedMembreIds: [],
            session: { formation: 'PARQUET', id: 'session-1' },
            submit: vi.fn(),
          }}
        >
          <ProcesVerbalForm />
        </ProcesVerbalContext>
      </MemoryRouter>
    </IntlProvider>
  );
}

describe('ProcesVerbalForm', () => {
  it('should fill the date and times of the restitution when the ordre du jour list in cache predates it', async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: false };
    const { rerender } = render(<ProcesVerbalFormTree />);
    expect(screen.getByRole('combobox', { name: /Ordre du jour/ })).toHaveValue('');

    mocks.ordresDuJour = {
      data: ordreDuJourList({
        absentMembres: [],
        date: { day: 13, month: 3, year: 2026 },
        endTime: { hours: 12, minutes: 15, seconds: 0 },
        hasRenunciation: true,
        id: 'notice-1',
        representantDsjId: 'representant-1',
        secretaireDeSeanceId: 'secretaireDeSeance-1',
        startTime: { hours: 10, minutes: 30, seconds: 0 },
      }),
      isFetchedAfterMount: true,
    };
    rerender(<ProcesVerbalFormTree />);

    expect(await screen.findByDisplayValue('10:30')).toHaveAccessibleName(/Heure de début de la séance/);
    expect(screen.getByLabelText(/Heure de fin de la séance/)).toHaveValue('12:15');
    expect(screen.getByLabelText(/Date de la séance/)).toHaveValue('2026-03-13');
  });

  it("should keep the ordre du jour chosen from the documentation table's button", async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(<ProcesVerbalFormTree />);

    const ordreDuJour = screen.getByRole('combobox', { name: /Ordre du jour/ });
    await waitFor(() => expect(ordreDuJour).toHaveValue('ordreDuJour-1'));
    expect(ordreDuJour).toBeDisabled();
    expect(ordreDuJour).toHaveAccessibleName(/Choisi depuis le tableau de la documentation/);
  });

  it('should not flag the fields the chosen ordre du jour leaves empty', async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(<ProcesVerbalFormTree />);

    await waitFor(() => expect(screen.getByLabelText(/Date de la séance/)).toHaveValue('2026-03-12'));
    expect(screen.queryAllByText(/Format incorrect/)).toHaveLength(0);
    expect(screen.queryByText('Veuillez sélectionner un secrétaire')).not.toBeInTheDocument();
  });

  it('should not claim a choice while the ordre du jour list is still the cached one', () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: false };
    render(<ProcesVerbalFormTree />);

    const ordreDuJour = screen.getByRole('combobox', { name: /Ordre du jour/ });
    expect(ordreDuJour).toBeDisabled();
    expect(ordreDuJour).not.toHaveAccessibleName(/Choisi depuis le tableau/);
  });

  it('should let the ordre du jour be chosen when the fresh list no longer offers the requested one', () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(<ProcesVerbalFormTree requestedOrdreDuJourId="ordre-du-jour-with-a-proces-verbal" />);

    expect(screen.getByRole('combobox', { name: /Ordre du jour/ })).toBeEnabled();
  });

  it('should ask for another ordre du jour when the refreshed list no longer offers the chosen one', async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    const { rerender } = render(<ProcesVerbalFormTree />);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Ordre du jour/ })).toHaveValue('ordreDuJour-1'),
    );

    mocks.ordresDuJour = {
      data: {
        items: ordreDuJourList(null).items.map((ordreDuJour) => ({ ...ordreDuJour, id: 'ordreDuJour-2' })),
      },
      isFetchedAfterMount: true,
    };
    rerender(<ProcesVerbalFormTree />);

    expect(await screen.findByText('Veuillez sélectionner un ordre du jour')).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Ordre du jour/ })).toBeEnabled();
  });

  it('should let the ordre du jour be chosen when the form opens from the menu', () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(<ProcesVerbalFormTree requestedOrdreDuJourId={null} />);

    expect(screen.getByRole('combobox', { name: /Ordre du jour/ })).toBeEnabled();
  });

  it('should not offer to update a procès-verbal until a field moves', async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(<ProcesVerbalFormTree procesVerbal={EXISTING_PROCES_VERBAL} procesVerbalId="proces-verbal-1" />);

    const update = screen.getByRole('button', { name: 'Mettre à jour' });
    expect(update).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: /Renonciation du ministère/ }));
    expect(update).toBeEnabled();
  });

  it('should let a procès-verbal that fell behind its ordre du jour be saved as it is', async () => {
    mocks.ordresDuJour = { data: ordreDuJourList(null), isFetchedAfterMount: true };
    render(
      <ProcesVerbalFormTree
        changedSinceValidation={['ORDRE_DU_JOUR_PROPOSITIONS']}
        procesVerbal={EXISTING_PROCES_VERBAL}
        procesVerbalId="proces-verbal-1"
      />,
    );

    // the resolver validates the loaded values asynchronously, the button opens once it is done
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mettre à jour' })).toBeEnabled());
  });
});
