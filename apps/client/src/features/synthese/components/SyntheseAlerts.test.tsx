import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { SyntheseContext } from '@/features/synthese/context/SyntheseContext';
import { makeSynthese } from '@/shared/storybook/synthese.fixtures';
import type { DetailedSyntheseDto } from '@api/types';

import { SyntheseAlerts } from './SyntheseAlerts';

const mocks = vi.hoisted(() => ({ isSg: true }));

vi.mock('@/features/auth/hooks/roles.hook', () => ({ useIsSg: () => mocks.isSg }));

function renderAlerts(synthese: Partial<Omit<DetailedSyntheseDto, 'synthese'>>) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <SyntheseContext
        value={{
          canWriteSynthese: true,
          propositionId: 'proposition-1',
          sessionId: 'session-1',
          synthese: makeSynthese(synthese),
        }}
      >
        <SyntheseAlerts />
      </SyntheseContext>
    </IntlProvider>,
  );
}

describe('SyntheseAlerts', () => {
  it('warns that a synthèse is probably no longer needed once a final issue is set', () => {
    renderAlerts({
      issue: { comment: null, label: 'avis conforme', status: 'FINAL', value: 'AVIS_CONFORME_OU_FAVORABLE' },
    });

    expect(screen.getByText(/une synthèse n'est probablement plus nécessaire/)).toBeInTheDocument();
  });

  it('does not warn while the decision is pending, where a synthèse stays relevant', () => {
    renderAlerts({
      issue: { comment: null, label: 'sursis à statuer', status: 'PENDING', value: 'SURSIS_A_STATUER' },
    });

    expect(screen.queryByText(/une synthèse n'est probablement plus nécessaire/)).not.toBeInTheDocument();
  });

  it('reminds the secretariat of the audition and the rapporteurs expected on the poste', () => {
    mocks.isSg = true;
    renderAlerts({ auditionRequired: true, rapporteursMissing: true });

    expect(
      screen.getByText('Une audition est à prévoir et 2 rapporteurs sont attendus pour ce poste'),
    ).toBeInTheDocument();
  });

  it('keeps these reminders from membres, who neither schedule auditions nor affect rapporteurs', () => {
    mocks.isSg = false;
    renderAlerts({ auditionRequired: true, rapporteursMissing: true });

    expect(screen.queryByText(/à prévoir|rapporteurs sont attendus/)).not.toBeInTheDocument();
  });

  it('tells a membre an audition will be scheduled', () => {
    mocks.isSg = false;
    renderAlerts({ auditionRequired: true });

    expect(screen.getByText('Magistrat à convoquer en audition')).toBeInTheDocument();
  });

  it('reminds the secretariat of the rapporteurs alone once the audition is scheduled', () => {
    mocks.isSg = true;
    renderAlerts({
      auditionDate: { day: 12, month: 12, year: 2099 },
      auditionRequired: true,
      auditionTime: { hours: 12, minutes: 30, seconds: 0 },
      rapporteursMissing: true,
    });

    expect(screen.getByText('2 rapporteurs sont attendus pour ce poste')).toBeInTheDocument();
  });
});
