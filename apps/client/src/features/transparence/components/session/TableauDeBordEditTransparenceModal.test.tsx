import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import type { DetailedNominationSessionDto } from '@api/types';

import { TableauDeBordEditTransparenceModal } from './TableauDeBordEditTransparenceModal';

const mocks = vi.hoisted(() => ({
  updateNominationSession: vi.fn(),
  validateSession: vi.fn(),
}));

vi.mock('@queries/auth.queries', () => ({ useUser: () => ({ user: { id: 'user-1' } }) }));

vi.mock('@queries/nomination-sessions.queries', () => ({
  useUpdateNominationSessionMutation: () => ({
    isPending: false,
    mutate: mocks.updateNominationSession,
  }),
  useValidateSessionMutation: () => ({ isPending: false, mutate: mocks.validateSession }),
}));

vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: vi.fn(), success: vi.fn() }) }));

const SESSION: DetailedNominationSessionDto = {
  date: { year: 2028, month: 3, day: 12 },
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  dsjPresentationDate: null,
  dueDate: { year: 2028, month: 4, day: 1 },
  formation: 'SIEGE',
  id: 'session-1',
  isArchivable: true,
  isArchived: false,
  isDeletable: true,
  isValidated: false,
  label: 'T 12/03/2028 (Transparence du 12 mars 2028)',
  name: 'Transparence du 12 mars 2028',
  observationsClosingDate: { year: 2028, month: 2, day: 1 },
  outcomes: [],
  positionStartDate: null,
  typeDeSaisine: 'TRANSPARENCE_GDS',
};

const onClose = vi.fn();

function renderModal(session: DetailedNominationSessionDto = SESSION) {
  return render(
    <MemoryRouter>
      <IntlProvider defaultLocale="fr" locale="fr">
        <ConfirmModalProvider>
          <TableauDeBordEditTransparenceModal onClose={onClose} onClosed={vi.fn()} open session={session} />
        </ConfirmModalProvider>
      </IntlProvider>
    </MemoryRouter>,
  );
}

const saveButton = () => screen.getByRole('button', { name: 'Enregistrer' });

beforeEach(() => {
  mocks.updateNominationSession.mockClear();
  mocks.validateSession.mockClear();
  onClose.mockClear();
});

describe('TableauDeBordEditTransparenceModal', () => {
  it('should keep the save button off until something changes', () => {
    renderModal();

    expect(saveButton()).toBeDisabled();
  });

  it('should drop an optional date cleared by the reader instead of refusing it', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.clear(screen.getByLabelText("Date d'échéance"));
    await user.click(saveButton());

    expect(screen.queryByText('Format de date invalide')).not.toBeInTheDocument();
    expect(mocks.updateNominationSession).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dueDate: null, positionStartDate: null }),
      }),
      expect.any(Object),
    );
  });

  it('should send the DSJ presentation date picked by the reader', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.type(screen.getByLabelText('Date de présentation DSJ'), '2028-03-20');
    await user.click(saveButton());

    expect(mocks.updateNominationSession).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ dsjPresentationDate: '2028-03-20' }) }),
      expect.any(Object),
    );
  });

  it('should drop the DSJ presentation date once cleared', async () => {
    const user = userEvent.setup();
    renderModal({ ...SESSION, dsjPresentationDate: { year: 2028, month: 3, day: 20 } });

    const input = screen.getByLabelText('Date de présentation DSJ');
    expect(input).toHaveValue('2028-03-20');

    await user.clear(input);
    await user.click(saveButton());

    expect(mocks.updateNominationSession).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ dsjPresentationDate: null }) }),
      expect.any(Object),
    );
  });

  it.each([
    { date: '0027-01-15', label: /^Date de la transparence/ },
    { date: '0027-01-15', label: /^Clôture du délai d'observation/ },
    { date: '0027-01-15', label: "Date d'échéance" },
    { date: '0027-01-15', label: 'Date de présentation DSJ' },
    { date: '2101-01-01', label: 'Date de présentation DSJ' },
    { date: '0027-01-15', label: 'Date de prise de poste' },
  ])('should refuse $date in « $label » and say which dates it takes', async ({ date, label }) => {
    const user = userEvent.setup();
    renderModal();

    const input = screen.getByLabelText(label);
    expect(input).toHaveAttribute('max', '2100-12-31');
    expect(input).toHaveAttribute('min', '2000-01-01');

    await user.clear(input);
    await user.type(input, date);
    await user.click(saveButton());

    expect(input).toHaveAccessibleDescription('Renseignez une date entre le 01/01/2000 et le 31/12/2100');
    expect(mocks.updateNominationSession).not.toHaveBeenCalled();
  });

  it.each(["Date d'échéance", 'Date de présentation DSJ', 'Date de prise de poste'])(
    'should refuse « %s » typed halfway instead of clearing it',
    async (label) => {
      const user = userEvent.setup();
      const date = { year: 2028, month: 4, day: 1 };
      renderModal({ ...SESSION, dsjPresentationDate: date, dueDate: date, positionStartDate: date });

      const input = screen.getByLabelText(label);
      await user.clear(input);
      // jsdom has no field typed halfway: Chrome gives it an empty value and this validity
      Object.defineProperty(input, 'validity', { value: { badInput: true } });
      await user.click(saveButton());

      expect(input).toHaveAccessibleDescription('Format de date invalide');
      expect(mocks.updateNominationSession).not.toHaveBeenCalled();
    },
  );

  it('should close only once the session validation has settled', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.clear(screen.getByLabelText("Date d'échéance"));
    await user.click(saveButton());

    const [, updateHandlers] = mocks.updateNominationSession.mock.calls[0];
    updateHandlers.onSuccess();

    expect(onClose).not.toHaveBeenCalled();

    const [, validateHandlers] = mocks.validateSession.mock.calls[0];
    validateHandlers.onSettled();

    expect(onClose).toHaveBeenCalled();
  });

  it('should close right away on an already validated session', async () => {
    const user = userEvent.setup();
    renderModal({ ...SESSION, isValidated: true });

    await user.clear(screen.getByLabelText("Date d'échéance"));
    await user.click(saveButton());

    mocks.updateNominationSession.mock.calls[0][1].onSuccess();

    expect(mocks.validateSession).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
