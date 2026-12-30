import { DateOnly } from '../../../utils/date-only';
import { facetedRows } from '../../../utils/faceted-rows';
import { alertsOf, type MagistratFacts } from '../domain/poste-alert';

import { statusAndAlertValues } from './magistrat-alerts';

const TODAY = new DateOnly(2026, 11, 13);
const PRESIDENT = { movesAfterSevenYears: true, retirementAge: 67 };

function magistrat(name: string, facts: Partial<MagistratFacts>) {
  const alerts = alertsOf(
    { birthDate: null, civility: null, installationDate: null, proposition: null, ...facts },
    PRESIDENT,
    TODAY,
  );
  return {
    alerts,
    name,
    status: { id: alerts.length > 0 ? ('MAY_BECOME_VACANT' as const) : ('OCCUPIED' as const) },
    vacanceStartDate: null,
  };
}

const IN_TEN_MONTHS_RETIREMENT = magistrat('retirement in ten months, proposition next month', {
  birthDate: new DateOnly(1960, 9, 13),
  proposition: {
    sessionDate: new DateOnly(2026, 12, 10),
    sessionName: 'Décembre',
    stage: 'PROPOSED',
    targetedPoste: null,
  },
});
const SOON_RETIREMENT = magistrat('retirement in three months', { birthDate: new DateOnly(1960, 2, 13) });
const WITHOUT_ALERT = magistrat('without alert', {});

describe('statusAndAlertValues', () => {
  it('ties the deadline asked to the alert asked', () => {
    const { counts, matching } = facetedRows(
      [IN_TEN_MONTHS_RETIREMENT, SOON_RETIREMENT, WITHOUT_ALERT],
      { alert: ['RETIREMENT'], deadline: ['WITHIN_SIX_MONTHS'], status: [] },
      (asked) => statusAndAlertValues(asked, TODAY),
    );

    expect(matching.map(({ name }) => name)).toEqual(['retirement in three months']);
    expect(counts.alert.get('PROPOSED_IN_SESSION')).toBe(1);
    expect(counts.deadline.get('WITHIN_TWELVE_MONTHS')).toBe(2);
  });
});
