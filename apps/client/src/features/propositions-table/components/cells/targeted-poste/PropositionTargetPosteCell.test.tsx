import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  makeSessionProposition,
  type PropositionOverrides,
} from '@/test-utils/factories/session-proposition.factory';

import { PropositionTargetPosteCell } from './PropositionTargetPosteCell';

const open = vi.fn();
const isSg = vi.fn();

vi.mock('./PropositionTargetPosteContext', () => ({
  usePropositionTargetPosteModal: () => ({ open }),
}));

vi.mock('@/features/auth/hooks/roles.hook', () => ({ useIsSgNavigation: () => isSg() }));

const POSTE = { content: { posteCible: 'Procureur de la République TJ GRASSE' } };

function renderCell(overrides: PropositionOverrides) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <PropositionTargetPosteCell proposition={makeSessionProposition(overrides)} />
    </IntlProvider>,
  );
}

/** only the alerted cell turns the poste into a button, the plain one stays text */
const posteButton = () => screen.queryByRole('button', { name: /Procureur de la République TJ GRASSE/ });

beforeEach(() => {
  vi.clearAllMocks();
  isSg.mockReturnValue(true);
});

describe('PropositionTargetPosteCell', () => {
  it('asks for the juridiction sheet the API requires, through the modal', async () => {
    const user = userEvent.setup();
    renderCell({ ...POSTE, juridictionSheetRequired: true });

    await user.click(posteButton()!);

    expect(open).toHaveBeenCalledWith(expect.objectContaining({ juridictionSheetRequired: true }));
  });

  it('shows the plain poste when no sheet is required', () => {
    renderCell({ ...POSTE, juridictionSheetRequired: false });

    expect(posteButton()).not.toBeInTheDocument();
    expect(screen.getByText(/Procureur de la République TJ GRASSE/)).toBeInTheDocument();
  });

  it('shows the plain poste in the membre space, even to an admin the API asks for the sheet', () => {
    isSg.mockReturnValue(false);
    renderCell({ ...POSTE, juridictionSheetRequired: true });

    expect(posteButton()).not.toBeInTheDocument();
  });
});
