import { DateOnly } from '../../../utils/date-only';

import { alertsOf, type MagistratFacts } from './poste-alert';
import { posteStatusOf } from './poste-status';
import { alertFacetValues, sortedByUrgency } from './poste-urgency';

const TODAY = new DateOnly(2026, 11, 13);
const PRESIDENT = { movesAfterSevenYears: true, retirementAge: 67 };
const NO_FILTER = { alert: [], deadline: [] };

function poste(
  name: string,
  facts: Partial<MagistratFacts> | null,
  vacanceStartDate: DateOnly | null = null,
) {
  const alerts = facts
    ? alertsOf(
        { birthDate: null, civility: null, installationDate: null, proposition: null, ...facts },
        PRESIDENT,
        TODAY,
      )
    : [];
  return {
    alerts,
    name,
    status: posteStatusOf(
      {
        alertCount: alerts.length,
        held: !!facts,
        vacance: vacanceStartDate
          ? { reason: 'RETRAITE', reasonDetail: null, startDate: vacanceStartDate }
          : null,
      },
      TODAY,
    ),
    vacanceStartDate,
  };
}

const LATER_RETIREMENT = poste('retirement in ten months, proposition next month', {
  birthDate: new DateOnly(1960, 9, 13),
  proposition: {
    sessionDate: new DateOnly(2026, 12, 10),
    sessionName: 'Décembre',
    stage: 'PROPOSED',
    targetedPoste: null,
  },
});
const SOON_RETIREMENT = poste('retirement in three months', { birthDate: new DateOnly(1960, 2, 13) });
const DECLARED = poste('vacance declared in two months', {}, new DateOnly(2027, 1, 13));
const OCCUPIED = poste('occupied without alert', {});
const VACANT = poste('vacant', null);

describe('alertFacetValues', () => {
  it('ties the deadline asked to the alert asked', () => {
    const values = alertFacetValues({ alert: ['RETIREMENT'], deadline: ['WITHIN_SIX_MONTHS'] }, TODAY);

    expect(values.alert(LATER_RETIREMENT.alerts)).toEqual(['PROPOSED_IN_SESSION']);
    expect(values.deadline(LATER_RETIREMENT)).toEqual(['WITHIN_TWELVE_MONTHS']);
  });

  it('answers the deadline of a declared vacance', () => {
    const values = alertFacetValues(NO_FILTER, TODAY);

    expect(values.deadline(poste('vacance in eight months', {}, new DateOnly(2027, 7, 21)))).toEqual([
      'WITHIN_TWELVE_MONTHS',
    ]);
    expect(values.deadline(poste('vacance started', {}, new DateOnly(2026, 11, 1)))).toEqual([
      'WITHIN_SIX_MONTHS',
      'WITHIN_TWELVE_MONTHS',
    ]);
    expect(values.deadline(poste('vacance in two years', {}, new DateOnly(2028, 11, 13)))).toEqual([]);
  });

  it('answers both deadlines for a juridiction without magistrat', () => {
    expect(alertFacetValues(NO_FILTER, TODAY).deadline(VACANT)).toEqual([
      'WITHIN_SIX_MONTHS',
      'WITHIN_TWELVE_MONTHS',
    ]);
  });

  it('leaves out a vacance when an alert is asked', () => {
    const values = alertFacetValues({ alert: ['RETIREMENT'], deadline: [] }, TODAY);

    expect(values.deadline(DECLARED)).toEqual([]);
    expect(values.deadline(VACANT)).toEqual([]);
  });
});

describe('sortedByUrgency', () => {
  const postes = [OCCUPIED, LATER_RETIREMENT, VACANT, SOON_RETIREMENT];

  it('keeps the occupied postes last in the other direction', () => {
    expect(sortedByUrgency(postes, NO_FILTER, true).map(({ name }) => name)).toEqual([
      'retirement in three months',
      'retirement in ten months, proposition next month',
      'vacant',
      'occupied without alert',
    ]);
  });

  it('puts the vacances first, then the earliest alerts, and the occupied postes last', () => {
    expect(sortedByUrgency(postes, NO_FILTER, false).map(({ name }) => name)).toEqual([
      'vacant',
      'retirement in ten months, proposition next month',
      'retirement in three months',
      'occupied without alert',
    ]);
  });

  it('sorts a vacance declared ahead by its start date', () => {
    expect(
      sortedByUrgency([OCCUPIED, SOON_RETIREMENT, DECLARED, LATER_RETIREMENT], NO_FILTER, false).map(
        ({ name }) => name,
      ),
    ).toEqual([
      'retirement in ten months, proposition next month',
      'vacance declared in two months',
      'retirement in three months',
      'occupied without alert',
    ]);
  });

  it('sorts on the alerts asked, not on a nearer one', () => {
    expect(
      sortedByUrgency(
        [LATER_RETIREMENT, SOON_RETIREMENT],
        { alert: ['RETIREMENT'], deadline: [] },
        false,
      ).map(({ name }) => name),
    ).toEqual(['retirement in three months', 'retirement in ten months, proposition next month']);
  });
});
