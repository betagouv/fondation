import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { NoticeDeRestitutionMetadataStep } from './NoticeDeRestitutionMetadataStep';

vi.mock('@/features/documents/components/AbsentMembreSelector', () => ({ AbsentMembreSelector: () => null }));
vi.mock('@/features/documents/components/RepresentantDsjSelector', () => ({
  RepresentantDsjSelector: () => null,
}));
vi.mock('@/features/documents/components/PresidentDeSeanceSelector', () => ({
  PresidentDeSeanceSelector: () => null,
}));
vi.mock('@/features/documents/context/notice-de-restitution.context', () => ({
  useNoticeDeRestitution: () => ({
    isDisabled: false,
    recordedMembreIds: [],
    setMetadata: vi.fn(),
    state: {
      absentMembreIds: [],
      date: null,
      formation: 'SIEGE',
      hasRenunciation: false,
      ordresDuJour: { 'ordreDuJour-1': {} },
      presidentDeSeanceId: null,
      representantDsjId: null,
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
          firstName: 'Louis',
          fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT',
          id: 'adjoint-1',
          lastName: 'Pasteur',
        },
        {
          firstName: 'Ada',
          fonctionAuCsm: 'SECRETAIRE_GENERAL',
          id: 'secretaire-general-1',
          lastName: 'Lovelace',
        },
      ],
    },
    isFetching: false,
  }),
}));

describe('NoticeDeRestitutionMetadataStep', () => {
  it('should preselect the secrétaire général even listed after an adjoint', async () => {
    render(<NoticeDeRestitutionMetadataStep />, {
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
