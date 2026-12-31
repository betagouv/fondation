import { DateOnly } from '../../../utils/date-only';

import { posteStatusOf } from './poste-status';

const today = new DateOnly(2026, 11, 16);

describe('posteStatusOf', () => {
  it.each([
    [
      new DateOnly(2026, 11, 16),
      {
        detail: 'Depuis le 16/11/2026',
        hint: null,
        id: 'VACANT',
        label: 'Vacant',
        reason: { id: 'RETRAITE', label: 'Retraite' },
      },
    ],
    [
      new DateOnly(2027, 3, 1),
      {
        detail: 'À compter du 01/03/2027',
        hint: null,
        id: 'MAY_BECOME_VACANT',
        label: 'Susceptible de devenir vacant',
        reason: { id: 'RETRAITE', label: 'Retraite' },
      },
    ],
  ])(
    'gives the reason and the date of a vacance declared from %s, even without alert',
    (startDate, status) => {
      expect(
        posteStatusOf(
          { alertCount: 0, held: true, vacance: { reason: 'RETRAITE', reasonDetail: null, startDate } },
          today,
        ),
      ).toEqual(status);
    },
  );

  it.each([
    [{ alertCount: 0, held: false, vacance: null }, 'VACANT'],
    [{ alertCount: 0, held: true, vacance: null }, 'OCCUPIED'],
    [{ alertCount: 1, held: true, vacance: null }, 'MAY_BECOME_VACANT'],
  ] as const)('gives the poste %j the status %s', (poste, status) => {
    expect(posteStatusOf(poste, today).id).toBe(status);
  });

  it.each([
    [new DateOnly(2026, 11, 16), 'Depuis le 16/11/2026'],
    [new DateOnly(2027, 3, 1), 'À compter du 01/03/2027'],
  ])('keeps vacant a poste its magistrat left with a vacance declared from %s', (startDate, detail) => {
    const vacance = { reason: 'RETRAITE', reasonDetail: null, startDate } as const;

    expect(posteStatusOf({ alertCount: 0, held: false, vacance }, today)).toEqual({
      detail,
      hint: null,
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'RETRAITE', label: 'Retraite' },
    });
  });

  it('keeps a declared vacance over the alerts', () => {
    const vacance = { reason: 'DECES', reasonDetail: null, startDate: new DateOnly(2026, 1, 5) } as const;

    expect(posteStatusOf({ alertCount: 2, held: true, vacance }, today).id).toBe('VACANT');
  });

  it('shows the detail of another reason on hover', () => {
    const vacance = {
      reason: 'AUTRE',
      reasonDetail: 'Détachement au ministère',
      startDate: new DateOnly(2026, 1, 5),
    } as const;

    expect(posteStatusOf({ alertCount: 0, held: true, vacance }, today)).toMatchObject({
      detail: 'Depuis le 05/01/2026',
      hint: 'Détachement au ministère',
      reason: { id: 'AUTRE', label: 'Autre motif' },
    });
  });
});
