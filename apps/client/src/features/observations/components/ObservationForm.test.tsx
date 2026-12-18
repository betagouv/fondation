import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ValidationError } from '@/utils/validation-error';
import type { FoundMagistrat } from '@queries/magistrats.queries';
import type { Observation } from '@queries/observations.queries';

import { ObservationForm } from './ObservationForm';

type FormState = { isDirty: boolean; isValid: boolean };

const createObservation = vi.fn();
const updateObservation = vi.fn();

let searchResults: FoundMagistrat[] = [];
let searchFailed = false;

let linkableAttachments: { observationId: string; fileId: string; name: string }[] = [];

vi.mock('@queries/observations.queries', () => ({
  useCreateObservationMutation: () => ({ mutate: createObservation, reset: vi.fn(), error: null }),
  useCreateObservationsMutation: () => ({ mutate: vi.fn(), reset: vi.fn(), error: null }),
  useUpdateObservationMutation: () => ({ mutate: updateObservation, reset: vi.fn(), error: updateError }),
  useSearchMagistratsQuery: () => ({
    data: searchFailed ? undefined : searchResults,
    isError: searchFailed,
    isLoading: false,
  }),
  useListObservationsAttachments: () => ({ data: { items: linkableAttachments } }),
  useObservationsQuery: () => ({ data: { canManageAttachments, observations: [] } }),
  useObservedNominationFilesQuery: () => ({ data: undefined }),
}));
let canManageAttachments = true;
let updateError: Error | null = null;

const PV = { observationId: 'other-observation', fileId: 'file-a', name: 'pv.pdf' };
const NOTE = { observationId: 'other-observation', fileId: 'file-b', name: 'note.pdf' };

const MARTIN: FoundMagistrat = {
  currentPosition: {
    function: { id: 'J', label: 'Juge' },
    jurisdiction: { id: 'TJ  NANTES', label: 'Tribunal judiciaire de Nantes' },
  },
  firstName: 'Léa',
  grade: 'G1',
  gradeAndJurisdiction: 'G1 - TJ NANTES',
  id: 'magistrat-1',
  lastName: 'Martin',
  name: 'MARTIN Léa',
  status: 'ACTIVE',
  usedName: null,
};

const DUPONT: FoundMagistrat = {
  currentPosition: {
    function: null,
    jurisdiction: { id: 'TJ  RENNES', label: 'Tribunal judiciaire de Rennes' },
  },
  firstName: 'Marc',
  grade: null,
  gradeAndJurisdiction: 'TJ RENNES',
  id: 'magistrat-2',
  lastName: 'Dupont',
  name: 'DUPONT Marc',
  status: 'INACTIVE',
  usedName: null,
};

const OBSERVATION: Observation = {
  audition: null,
  createdAt: '2026-07-13',
  createdBy: { firstName: 'Anne', id: 'user-1', lastName: 'Roy' },
  dateReception: '2026-07-02T00:00:00.000Z',
  description: 'Observation initiale',
  files: [
    { addedAt: '2026-07-02T08:30:00.000Z', addedBy: null, id: 'file-1', name: 'courrier.pdf', size: null },
    { addedAt: '2026-07-02T08:30:00.000Z', addedBy: null, id: 'file-2', name: 'annexe.docx', size: null },
  ],
  followUp: null,
  id: 'observation-1',
  magistrat: {
    currentPosition: null,
    firstName: 'Léa',
    id: 'magistrat-1',
    lastName: 'Martin',
    name: 'MARTIN Léa',
  },
  observantObservationsCount: 1,
  relatedPropositions: [],
};

function renderForm(observation?: Observation, onFormStateChange?: (state: FormState) => void) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <ConfirmModalProvider>
        <ObservationForm
          onFormStateChange={onFormStateChange}
          onPending={vi.fn()}
          sessionId="session-1"
          target={{ kind: 'nominationFile', nominationFileId: 'nomination-file', observation }}
        />
        <button form="observation-form" type="submit">
          Envoyer
        </button>
      </ConfirmModalProvider>
    </IntlProvider>,
  );
}

const removeFileButton = (name: string) =>
  screen.getByRole('button', { name: `Supprimer ${name}` }) as HTMLButtonElement;

const searchInput = () => screen.getByRole('combobox');

async function search(user: ReturnType<typeof userEvent.setup>) {
  await user.type(searchInput(), 'mar');
  return screen.findAllByRole('option');
}

beforeEach(() => {
  vi.clearAllMocks();
  canManageAttachments = true;
  updateError = null;
  searchResults = [];
  searchFailed = false;
  linkableAttachments = [];
});

describe('ObservationForm linkable attachments', () => {
  it('links an attachment coming from another observation', async () => {
    const user = userEvent.setup();
    linkableAttachments = [PV];
    renderForm(OBSERVATION);

    await user.click(screen.getByRole('button', { name: /pv\.pdf/ }));

    expect(screen.getByRole('button', { name: /pv\.pdf/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('unlinks one attachment without dropping the other one from the same observation', async () => {
    const user = userEvent.setup();
    linkableAttachments = [PV, NOTE];
    renderForm(OBSERVATION);

    await user.click(screen.getByRole('button', { name: /pv\.pdf/ }));
    await user.click(screen.getByRole('button', { name: /note\.pdf/ }));
    await user.click(screen.getByRole('button', { name: /pv\.pdf/ }));

    expect(screen.getByRole('button', { name: /pv\.pdf/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /note\.pdf/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('submits the linked attachments', async () => {
    const user = userEvent.setup();
    linkableAttachments = [PV, NOTE];
    renderForm(OBSERVATION);

    await user.click(screen.getByRole('button', { name: /note\.pdf/ }));
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(updateObservation).toHaveBeenCalledWith(
      expect.objectContaining({
        linkedObservationsAttachments: [{ observationId: NOTE.observationId, fileId: NOTE.fileId }],
      }),
      expect.anything(),
    );
  });
});

describe('ObservationForm magistrat combobox', () => {
  it('describes each option by the grade and the labels of the current position', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    const [martin, dupont] = await search(user);

    expect(martin).toHaveTextContent('G1 - Juge Tribunal judiciaire de Nantes');
    expect(dupont).toHaveTextContent('Tribunal judiciaire de Rennes');
    expect(dupont).not.toHaveTextContent('TJ');
  });

  it('labels the selected magistrat with their current position', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN];
    renderForm();

    const [martin] = await search(user);
    await user.click(martin!);

    expect(
      screen.getByRole('button', { name: /MARTIN Léa - Juge Tribunal judiciaire de Nantes/ }),
    ).toBeInTheDocument();
  });

  it('drops the magistrat chosen once the search is typed again', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN];
    renderForm();

    const [martin] = await search(user);
    await user.click(martin!);
    await user.type(searchInput(), 'x');

    expect(screen.queryByRole('button', { name: /MARTIN Léa - Juge/ })).not.toBeInTheDocument();
  });

  it('tells when the search fails rather than finding no magistrat', async () => {
    const user = userEvent.setup();
    searchFailed = true;
    renderForm();

    await user.type(searchInput(), 'mar');

    expect(await screen.findByText("La recherche n'a pas pu aboutir")).toBeInTheDocument();
    expect(screen.queryByText('Aucun résultat')).not.toBeInTheDocument();
  });

  it('exposes the results as options of a listbox', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    const options = await search(user);

    expect(options).toHaveLength(2);
    expect(searchInput()).toHaveAttribute('aria-expanded', 'true');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('points aria-activedescendant at the option the arrow keys reach', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    const options = await search(user);
    await user.keyboard('{ArrowDown}');

    expect(searchInput()).toHaveAttribute('aria-activedescendant', options[1]!.id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
  });

  it('selects the active option with Enter', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    await search(user);
    await user.keyboard('{ArrowDown}{Enter}');

    expect(screen.getByText(/dupont/i)).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the listbox when the focus leaves the combobox', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    await search(user);
    await user.click(screen.getByLabelText(/Date de réception/));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the listbox with Escape', async () => {
    const user = userEvent.setup();
    searchResults = [MARTIN, DUPONT];
    renderForm();

    await search(user);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(searchInput()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('ObservationForm', () => {
  it('stays invalid until every mandatory field is filled', async () => {
    const user = userEvent.setup();
    const onFormStateChange = vi.fn<(state: FormState) => void>();
    searchResults = [MARTIN];

    renderForm(undefined, onFormStateChange);
    const lastState = () => onFormStateChange.mock.lastCall?.[0];

    expect(lastState()).toEqual({ isDirty: false, isValid: false });

    await user.type(screen.getByLabelText(/Date de réception/), '2026-01-02');
    expect(lastState()).toEqual({ isDirty: true, isValid: false });

    const [option] = await search(user);
    await user.click(option!);

    expect(lastState()).toEqual({ isDirty: true, isValid: true });
  });

  it('becomes valid on its own when it opens on an existing observation', async () => {
    const onFormStateChange = vi.fn<(state: FormState) => void>();

    renderForm(OBSERVATION, onFormStateChange);

    await waitFor(() =>
      expect(onFormStateChange.mock.lastCall?.[0]).toEqual({ isDirty: false, isValid: true }),
    );
  });

  it('detaches the removed file and keeps the other one', async () => {
    const user = userEvent.setup();
    renderForm(OBSERVATION);

    await user.click(removeFileButton('courrier.pdf'));
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(updateObservation).toHaveBeenCalledWith(
      expect.objectContaining({ observationId: 'observation-1', detachFileIds: ['file-1'] }),
      expect.anything(),
    );
  });

  it('tells why the update was refused', () => {
    updateError = new ValidationError('Une observation de ce magistrat existe déjà pour ce dossier');
    renderForm(OBSERVATION);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Erreur pendant la mise à jour. Une observation de ce magistrat existe déjà pour ce dossier',
    );
  });

  it('keeps the files of an observation in a dossier figé', () => {
    canManageAttachments = false;
    renderForm(OBSERVATION);

    expect(screen.getByText('courrier.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer courrier.pdf' })).not.toBeInTheDocument();
  });

  it.each([
    { observantObservationsCount: 1, warns: true },
    { observantObservationsCount: 2, warns: false },
  ])(
    'warns before replacing an observant who would lose their audition: $warns',
    async ({ observantObservationsCount, warns }) => {
      const user = userEvent.setup();
      searchResults = [DUPONT];
      renderForm({
        ...OBSERVATION,
        audition: { date: { day: 12, month: 3, year: 2028 }, time: { hours: 10, minutes: 30, seconds: 0 } },
        observantObservationsCount,
      });

      await user.clear(searchInput());
      await search(user);
      await user.keyboard('{ArrowDown}{Enter}');
      await user.click(screen.getByRole('button', { name: 'Envoyer' }));

      expect(screen.queryByRole('dialog', { name: "Changer l'observant" }) !== null).toBe(warns);
      expect(updateObservation).toHaveBeenCalledTimes(warns ? 0 : 1);
    },
  );

  it('detaches nothing when the user removes no file', async () => {
    const user = userEvent.setup();
    renderForm(OBSERVATION);

    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(updateObservation).toHaveBeenCalledWith(
      expect.objectContaining({ detachFileIds: [] }),
      expect.anything(),
    );
  });

  it('accepts an observation carrying only an attachment', async () => {
    const user = userEvent.setup();
    renderForm({ ...OBSERVATION, description: '' });

    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(updateObservation).toHaveBeenCalled();
  });

  it('accepts an observation left without text nor attachment as the domain allows it', async () => {
    const user = userEvent.setup();
    renderForm({ ...OBSERVATION, description: '', files: [OBSERVATION.files[0]!] });

    await user.click(removeFileButton('courrier.pdf'));
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(updateObservation).toHaveBeenCalledWith(
      expect.objectContaining({ detachFileIds: ['file-1'] }),
      expect.anything(),
    );
  });
});
