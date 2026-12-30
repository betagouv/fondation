import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import type { GetObservationDetailsResponseDto } from '@api/types';

import { ObservationAuditionCard } from './ObservationAuditionCard';

vi.mock('@/features/auth/hooks/roles.hook', () => ({ useIsSg: () => true }));
vi.mock(
  '@/features/propositions-table/components/cells/magistrat-side-panel/components/audition-date/AuditionDateForm',
  () => ({
    AuditionDateForm: (props: { isShared?: boolean }) =>
      props.isShared ? 'shared audition' : 'own audition',
  }),
);

const SHARED_OBSERVATION = {
  canEdit: true,
  id: 'observation-1',
  observant: { audition: null, auditionScheduling: 'SCHEDULABLE' },
  observedMagistrat: { name: 'Honorine VALROSE', proposedPoste: 'Procureur général CA MONTPELLIER' },
  relatedPropositions: [
    {
      magistratName: 'Gertrude MONTFERRAND',
      observationId: 'observation-2',
      proposedPoste: 'Procureur de la République TJ LYON',
    },
  ],
} as unknown as GetObservationDetailsResponseDto;

describe('ObservationAuditionCard', () => {
  it('warns about a shared audition when editing it rather than listing the observations', () => {
    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <ObservationAuditionCard
          observation={SHARED_OBSERVATION}
          propositionId="proposition-1"
          sessionId="session-1"
        />
      </IntlProvider>,
    );

    expect(screen.getByText('shared audition')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
