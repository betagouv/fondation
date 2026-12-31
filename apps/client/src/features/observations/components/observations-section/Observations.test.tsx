import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ValidationError } from '@/utils/validation-error';
import type { Observation } from '@queries/observations.queries';

import { Observations } from './Observations';

const isSg = vi.fn(() => true);
vi.mock('@/features/auth/hooks/roles.hook', () => ({ useIsSgNavigation: () => isSg() }));

const open = vi.fn();
vi.mock('@/features/observations/context/ObservationsModalContext', () => ({
  useObservationsModal: () => ({ edit: vi.fn(), open, requestDelete: vi.fn() }),
}));

const makeObservation = (id: string) => ({
  attachments: [],
  dateReception: '2025-01-10',
  description: null,
  followUp: null,
  id,
  magistrat: { currentPoste: null, id: 'magistrat-1', name: 'RAVEL Maurice' },
  relatedPropositions: [] as Observation['relatedPropositions'],
});

const withAttachment = () =>
  ({
    ...makeObservation('obs-1'),
    attachments: [
      {
        addedAt: '2025-01-10T10:00:00.000Z',
        addedBy: null,
        id: 'file-1',
        name: 'courrier.pdf',
        size: 1024,
      },
    ],
  }) as never;

let observations: ReturnType<typeof makeObservation>[] = [];
let canManageAttachments = true;
const waitForConfirmation = vi.fn(async () => ({ isConfirmed: true }));
vi.mock('@/shared/context/confirm-modal', () => ({ useConfirmModal: () => ({ waitForConfirmation }) }));
const openRenaming = vi.fn();
vi.mock('@/shared/components/rename-attachment', () => ({
  useRenameAttachmentModal: () => ({ modal: null, open: openRenaming }),
}));
const updateObservation = vi.fn();
vi.mock('@queries/auth.queries', () => ({ useUser: () => ({ user: { id: 'user-1' } }) }));
const getAttachmentUrl = vi.fn();
const toastError = vi.fn();
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: toastError }) }));
const cancelTab = vi.fn();
vi.mock('@/shared/hooks/useTab', () => ({
  useTab: () => ({ openDeferred: () => ({ cancel: cancelTab, settle: vi.fn() }) }),
}));
vi.mock('@queries/files.queries', () => ({
  useDownloadFileMutation: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('@queries/observations.queries', () => ({
  useGetObservationAttachmentUrlMutation: () => ({ isPending: false, mutate: getAttachmentUrl }),
  useObservationsQuery: () => ({ data: { canManageAttachments, observations } }),
  useRenameObservationAttachmentMutation: () => ({ mutateAsync: vi.fn() }),
  useUpdateObservationMutation: () => ({ isPending: false, mutate: updateObservation }),
}));

function renderObservations(content: { observantsAnnonces?: string[] | null; readOnly?: boolean } = {}) {
  return render(
    <MemoryRouter>
      <IntlProvider defaultLocale="fr" locale="fr">
        <Observations
          magistratName="RAVEL Maurice"
          observantsAnnonces={content.observantsAnnonces ?? null}
          propositionId="proposition-1"
          readOnly={content.readOnly}
          sessionId="session-1"
        />
      </IntlProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  isSg.mockReturnValue(true);
  observations = [];
  canManageAttachments = true;
});

describe('Observations', () => {
  it('links the other propositions the observant observed', () => {
    observations = [
      {
        ...makeObservation('obs-1'),
        relatedPropositions: [
          {
            magistratName: 'HARENDT Anna',
            number: 12,
            observationId: 'obs-12',
            propositionId: 'proposition-12',
          },
          {
            magistratName: 'BOURDIEU Pierre',
            number: null,
            observationId: 'obs-2',
            propositionId: 'proposition-2',
          },
        ],
      },
    ];

    renderObservations();

    expect(screen.getByRole('link', { name: 'n° 12' })).toHaveAttribute(
      'href',
      expect.stringContaining('obs-12'),
    );
    expect(screen.getByRole('link', { name: 'BOURDIEU Pierre' })).toHaveAttribute(
      'href',
      expect.stringContaining('obs-2'),
    );
  });

  it('shows the empty state when there is neither announced observant nor observation', () => {
    renderObservations();

    expect(screen.getByText('Aucun observant sur cette proposition')).toBeInTheDocument();
  });

  it('uses the singular heading without the count for a single observation', () => {
    observations = [makeObservation('obs-1')];
    renderObservations({ observantsAnnonces: ['Tribunal de Lyon'] });

    expect(screen.getByRole('heading', { name: 'Observant' })).toBeInTheDocument();
    expect(screen.getByText('Tribunal de Lyon')).toBeInTheDocument();
  });

  it('uses the plural heading with the count for several observations', () => {
    observations = [makeObservation('obs-1'), makeObservation('obs-2')];
    renderObservations({ observantsAnnonces: ['Tribunal de Lyon'] });

    expect(screen.getByRole('heading', { name: 'Observants (2)' })).toBeInTheDocument();
  });

  it('uses the plural heading without count when no observation is received yet', () => {
    renderObservations({ observantsAnnonces: ['Tribunal de Lyon', 'Cour de Paris'] });

    expect(screen.getByRole('heading', { name: 'Observants' })).toBeInTheDocument();
  });

  it('lets an SG add an observation', async () => {
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(open).toHaveBeenCalledWith(
      { id: 'proposition-1', name: 'RAVEL Maurice', sessionId: 'session-1' },
      'create',
    );
  });

  it('hides the add button from an SG when read only', () => {
    renderObservations({ observantsAnnonces: ['Tribunal de Lyon'], readOnly: true });

    expect(screen.queryByRole('button', { name: 'Ajouter' })).not.toBeInTheDocument();
  });

  it('hides the add button from a membre', () => {
    isSg.mockReturnValue(false);
    renderObservations({ observantsAnnonces: ['Tribunal de Lyon'] });

    expect(screen.queryByRole('button', { name: 'Ajouter' })).not.toBeInTheDocument();
  });

  it('collapses back the observations expanded with the show more button', async () => {
    const user = userEvent.setup();
    observations = ['obs-1', 'obs-2', 'obs-3', 'obs-4'].map(makeObservation);
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Afficher plus (1)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Afficher moins' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('renders nothing for a membre when there is neither announced observant nor observation', () => {
    isSg.mockReturnValue(false);
    renderObservations();

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByText('Aucun observant sur cette proposition')).not.toBeInTheDocument();
  });

  it('tells the opening of an attachment failed', async () => {
    observations = [withAttachment()];
    getAttachmentUrl.mockImplementation((_vars, options) => options.onError(new Error('network')));
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Voir la pièce jointe' }));
    await user.click(screen.getByRole('button', { name: 'courrier' }));

    expect(cancelTab).toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'L\'ouverture de "courrier.pdf" a échoué' }),
    );
  });

  it('tells the download of an attachment failed', async () => {
    observations = [withAttachment()];
    getAttachmentUrl.mockImplementation((_vars, options) => options.onError(new Error('network')));
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Voir la pièce jointe' }));
    await user.click(screen.getByRole('button', { name: 'Télécharger courrier.pdf' }));

    expect(toastError).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Le téléchargement de "courrier.pdf" a échoué' }),
    );
  });

  it('lets an SG rename and remove an attachment of an observation', async () => {
    observations = [withAttachment()];
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Voir la pièce jointe' }));
    await user.click(screen.getByRole('button', { name: 'Renommer courrier.pdf' }));
    await user.click(screen.getByRole('button', { name: 'Supprimer courrier.pdf' }));

    expect(openRenaming).toHaveBeenCalledWith(expect.objectContaining({ id: 'file-1' }));
    expect(updateObservation).toHaveBeenCalledWith(
      expect.objectContaining({
        dateReception: '2025-01-10',
        detachFileIds: ['file-1'],
        magistratId: 'magistrat-1',
      }),
      expect.anything(),
    );
  });

  it('tells why the removal of an attachment failed', async () => {
    observations = [withAttachment()];
    updateObservation.mockImplementation((_vars, options) =>
      options.onError(new ValidationError('Le dossier a été figé entre-temps.')),
    );
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Voir la pièce jointe' }));
    await user.click(screen.getByRole('button', { name: 'Supprimer courrier.pdf' }));

    expect(toastError).toHaveBeenCalledWith({
      description: 'Le dossier a été figé entre-temps.',
      title: 'La suppression de "courrier.pdf" a échoué',
    });
  });

  it('keeps the attachments of an observation as they are in a proposition figée', async () => {
    canManageAttachments = false;
    observations = [withAttachment()];
    const user = userEvent.setup();
    renderObservations();

    await user.click(screen.getByRole('button', { name: 'Voir la pièce jointe' }));

    expect(screen.queryByRole('button', { name: 'Renommer courrier.pdf' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer courrier.pdf' })).not.toBeInTheDocument();
  });
});
