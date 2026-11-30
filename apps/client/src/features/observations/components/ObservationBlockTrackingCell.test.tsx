import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import type { FollowedUpObservation } from '@queries/observations.queries';

import { ObservationBlockTrackingCell } from './ObservationBlockTrackingCell';

const reset = vi.hoisted(() => vi.fn());

vi.mock('@queries/observations.queries', () => ({
  useUpdateObservationBlockTrackingMutation: () => ({
    isError: true,
    isPending: false,
    mutate: vi.fn(),
    reset,
  }),
}));

const ROW: FollowedUpObservation = {
  laterPropositions: [],
  observation: {
    dateReception: { day: 1, month: 5, year: 2026 },
    followUp: 'ALERT',
    id: 'observation-1',
    nominationFile: {
      id: 'file-1',
      magistrat: { currentPosition: null, grade: null, id: null, name: 'CORVISART Blanche' },
      number: 1,
      targeted: { grade: null, position: null },
    },
    observant: { currentPosition: null, id: 'observant-1', name: 'DAUBENTON Lucien' },
  },
  session: {
    date: { day: 22, month: 4, year: 2026 },
    id: 'session-1',
    name: 'Transparence annuelle',
    status: 'ONGOING',
  },
  tracking: { comment: null, status: 'IN_PROGRESS' },
};

describe('ObservationBlockTrackingCell', () => {
  it('should tell a failed tracking inside the modal, where a toast would stay hidden', async () => {
    render(
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <ObservationBlockTrackingCell row={ROW} />
      </IntlProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Modifier le suivi du bloc' }));

    expect(screen.getByRole('alert')).toHaveTextContent("Le suivi n'a pas pu être enregistré");
  });

  it('should clear a failed tracking once the status is changed, the message no longer applying', async () => {
    render(
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <ObservationBlockTrackingCell row={ROW} />
      </IntlProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Modifier le suivi du bloc' }));
    await userEvent.click(screen.getByLabelText('Terminé'));

    expect(reset).toHaveBeenCalled();
  });
});
