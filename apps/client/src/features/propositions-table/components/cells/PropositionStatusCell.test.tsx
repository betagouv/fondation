import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { frFormat } from '@/i18n/formats';
import type { SessionPropositionStatus } from '@queries/sessions.queries';

import { PropositionStatusCell } from './PropositionStatusCell';

function renderCell(status: SessionPropositionStatus) {
  return render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <PropositionStatusCell status={status} />
    </IntlProvider>,
  );
}

describe('PropositionStatusCell', () => {
  it('waits when the proposition belongs to no document', () => {
    renderCell({ dates: [], value: 'A_RESTITUER' });

    expect(screen.getByText('En attente')).toBeInTheDocument();
  });

  it('shows the ordre du jour acronym, spells it out for assistive tech, and dates it', () => {
    renderCell({ dates: [{ day: 1, month: 6, year: 2026 }], value: 'DSJ_PLANNED' });

    expect(screen.getByText('ODJ')).toHaveAttribute('aria-hidden');
    expect(screen.getByText('Ordre du jour')).toHaveClass('fr-sr-only');
    expect(screen.getByText('01/06/2026')).toBeInTheDocument();
  });

  it('only dates the latest ordre du jour when the proposition was listed in several', () => {
    renderCell({
      dates: [
        { day: 1, month: 7, year: 2026 },
        { day: 1, month: 6, year: 2026 },
      ],
      value: 'DSJ_PLANNED',
    });

    expect(screen.getAllByText(/^\d{2}\/\d{2}\/\d{4}$/).map((date) => date.textContent)).toEqual([
      '01/07/2026',
    ]);
  });

  it('shows the procès-verbal acronym, spells it out for assistive tech, and dates it', () => {
    renderCell({ dates: [{ day: 8, month: 6, year: 2026 }], value: 'DSJ_RESTITUE' });

    expect(screen.getByText('PV')).toHaveAttribute('aria-hidden');
    expect(screen.getByText('Procès-verbal')).toHaveClass('fr-sr-only');
    expect(screen.getByText('08/06/2026')).toBeInTheDocument();
  });
});
