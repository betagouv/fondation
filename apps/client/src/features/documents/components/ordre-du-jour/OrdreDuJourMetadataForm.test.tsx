import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { OrdreDuJourMetadataForm } from './OrdreDuJourMetadataForm';

const PRESIDENT_ID = '0f8a3f3e-2d6b-4c1a-9f1e-6a7b8c9d0e11';

const mocks = vi.hoisted(() => ({ fonctionAuCsm: 'PRESIDENT_SIEGE' }));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDocsMembersQuery: () => ({
    data: {
      items: [
        {
          firstName: 'Anne',
          fonctionAuCsm: mocks.fonctionAuCsm,
          id: PRESIDENT_ID,
          lastName: 'Martin',
        },
      ],
    },
    isFetching: false,
  }),
}));

function renderForm() {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <OrdreDuJourMetadataForm formation="SIEGE" onSubmit={vi.fn()} submitLabel="Continuer" />
    </IntlProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Date de la séance de restitution/), {
    target: { value: '2026-12-01' },
  });
}

describe('OrdreDuJourMetadataForm', () => {
  it('lets the user continue once the meeting date is filled, the president of the formation being preselected', async () => {
    mocks.fonctionAuCsm = 'PRESIDENT_SIEGE';
    renderForm();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuer' })).toBeEnabled());
  });

  it('shows no président de séance when no member is president of the formation', () => {
    mocks.fonctionAuCsm = 'PRESIDENT_SUPPLEANT_SIEGE';
    renderForm();

    expect(screen.getByLabelText(/Président de séance/)).toHaveDisplayValue('Sélectionner un président');
  });
});
