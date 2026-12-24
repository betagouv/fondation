import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { PresentationMetadataStep } from './PresentationMetadataStep';

vi.mock('@/features/documents/components/AbsentMemberSelector', () => ({ AbsentMemberSelector: () => null }));
vi.mock('@/features/documents/components/JusticeContactSelector', () => ({
  JusticeContactSelector: () => null,
}));
vi.mock('@/features/documents/components/PresidentDeSeanceSelector', () => ({
  PresidentDeSeanceSelector: () => null,
}));
vi.mock('@/features/documents/context/presentation-plan.context', () => ({
  usePresentationPlan: () => ({
    isDisabled: false,
    recordedMemberIds: [],
    setMetadata: vi.fn(),
    state: {
      absentMemberIds: [],
      date: null,
      formation: 'SIEGE',
      hasRenunciation: false,
      justiceContactId: null,
      ordresDuJour: { 'ordreDuJour-1': {} },
      presidentDeSeanceId: null,
      secretaireDeSeanceId: null,
      time: null,
    },
  }),
}));
vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDetailsOrdreDuJourMetadataQuery: () => ({ data: undefined }),
  useListSecretairesDeSeanceQuery: () => ({
    data: {
      items: [
        {
          fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT',
          firstName: 'Louis',
          id: 'adjoint-1',
          lastName: 'Pasteur',
        },
        {
          fonctionAuCsm: 'SECRETAIRE_GENERAL',
          firstName: 'Ada',
          id: 'secretaire-general-1',
          lastName: 'Lovelace',
        },
      ],
    },
    isFetching: false,
  }),
}));

describe('PresentationMetadataStep', () => {
  it('should preselect the secrétaire général even listed after an adjoint', async () => {
    render(<PresentationMetadataStep />, {
      wrapper: (props: { children: ReactNode }) => (
        <IntlProvider defaultLocale="fr" locale="fr">
          <MemoryRouter>{props.children}</MemoryRouter>
        </IntlProvider>
      ),
    });

    expect(await screen.findByRole('combobox', { name: /Secrétaire de séance/ })).toHaveValue(
      'secretaire-general-1',
    );
  });
});
