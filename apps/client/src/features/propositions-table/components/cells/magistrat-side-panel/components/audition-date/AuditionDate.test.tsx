import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { PropositionsTableContext } from '@/features/propositions-table/context/propositions-table.context';
import { frFormat } from '@/i18n/formats';
import { makeSessionOutcomes } from '@/test-utils/factories/session-outcomes.factory';
import {
  makeSessionProposition,
  type PropositionOverrides,
} from '@/test-utils/factories/session-proposition.factory';

import { AuditionDate } from './AuditionDate';

vi.mock('@/shared/context/confirm-modal', () => ({
  useConfirmModal: () => ({ waitForConfirmation: vi.fn() }),
}));
vi.mock('@queries/auditions.queries', () => ({
  usePropositionAuditionHistoryQuery: () => ({ data: { scheduled: null } }),
}));

function renderAudition(overrides: PropositionOverrides) {
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <PropositionsTableContext
          value={{
            canManage: true,
            formation: 'SIEGE',
            outcomes: makeSessionOutcomes('SIEGE'),
            sessionId: 'session-1',
          }}
        >
          <AuditionDate editable proposition={makeSessionProposition(overrides)} />
        </PropositionsTableContext>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('AuditionDate', () => {
  it('plans the audition a poste asks for, ready to be scheduled', () => {
    renderAudition({ auditionRequired: true, auditionRequirement: 'POSTE' });

    const toggle = screen.getByRole('checkbox', { name: 'Prévoir une audition' });
    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
    expect(screen.getByRole('tooltip', { hidden: true })).toHaveTextContent(
      'Une audition est à prévoir pour ce poste',
    );
    expect(screen.getByLabelText('Date')).toBeInTheDocument();
  });

  it('keeps the audition a poste asks for once scheduled', () => {
    renderAudition({
      auditionDate: { day: 12, month: 12, year: 2028 },
      auditionRequired: true,
      auditionRequirement: 'POSTE',
      auditionTime: { hours: 9, minutes: 30, seconds: 0 },
    });

    expect(screen.getByRole('checkbox', { name: 'Prévoir une audition' })).toBeChecked();
    expect(screen.getByRole('tooltip', { hidden: true })).toHaveTextContent(
      'Une audition est à prévoir pour ce poste',
    );
  });

  it('lets the secretariat add an audition where nothing was planned', () => {
    renderAudition({ auditionRequired: false });

    expect(screen.getByRole('checkbox', { name: 'Prévoir une audition' })).not.toBeChecked();
    expect(screen.queryByRole('tooltip', { hidden: true })).not.toBeInTheDocument();
  });

  it('keeps an added audition open to a change of mind once scheduled', () => {
    renderAudition({
      auditionDate: { day: 12, month: 12, year: 2028 },
      auditionRequired: true,
      auditionTime: { hours: 9, minutes: 30, seconds: 0 },
    });

    const toggle = screen.getByRole('checkbox', { name: 'Prévoir une audition' });
    expect(toggle).toBeChecked();
    expect(toggle).toBeEnabled();
    expect(screen.getByLabelText('Date')).toBeInTheDocument();
  });
});
