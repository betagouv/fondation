import { DateOnly } from '../../../utils/date-only';

import { positionStatusOf } from './position-status';

const today = new DateOnly(2026, 11, 16);

describe('positionStatusOf', () => {
  it.each([
    [
      new DateOnly(2026, 11, 16),
      {
        detail: 'Depuis le 16/11/2026',
        hint: null,
        id: 'VACANT',
        label: 'Vacant',
        reason: { id: 'RETIREMENT', label: 'Retraite' },
      },
    ],
    [
      new DateOnly(2027, 3, 1),
      {
        detail: 'À compter du 01/03/2027',
        hint: null,
        id: 'MAY_BECOME_VACANT',
        label: 'Susceptible de devenir vacant',
        reason: { id: 'RETIREMENT', label: 'Retraite' },
      },
    ],
  ])(
    'gives the reason and the date of a vacancy declared from %s, even without alert',
    (startDate, status) => {
      expect(
        positionStatusOf(
          { alertCount: 0, held: true, vacancy: { reason: 'RETIREMENT', reasonDetail: null, startDate } },
          today,
        ),
      ).toEqual(status);
    },
  );

  it.each([
    [{ alertCount: 0, held: false, vacancy: null }, 'VACANT'],
    [{ alertCount: 0, held: true, vacancy: null }, 'OCCUPIED'],
    [{ alertCount: 1, held: true, vacancy: null }, 'MAY_BECOME_VACANT'],
  ] as const)('gives the position %j the status %s', (position, status) => {
    expect(positionStatusOf(position, today).id).toBe(status);
  });

  it.each([
    [new DateOnly(2026, 11, 16), 'Depuis le 16/11/2026'],
    [new DateOnly(2027, 3, 1), 'À compter du 01/03/2027'],
  ])('keeps vacant a position its holder left with a vacancy declared from %s', (startDate, detail) => {
    const vacancy = { reason: 'RETIREMENT', reasonDetail: null, startDate } as const;

    expect(positionStatusOf({ alertCount: 0, held: false, vacancy }, today)).toEqual({
      detail,
      hint: null,
      id: 'VACANT',
      label: 'Vacant',
      reason: { id: 'RETIREMENT', label: 'Retraite' },
    });
  });

  it('keeps a declared vacancy over the alerts', () => {
    const vacancy = { reason: 'DEATH', reasonDetail: null, startDate: new DateOnly(2026, 1, 5) } as const;

    expect(positionStatusOf({ alertCount: 2, held: true, vacancy }, today).id).toBe('VACANT');
  });

  it('shows the detail of another reason on hover', () => {
    const vacancy = {
      reason: 'OTHER',
      reasonDetail: 'Détachement au ministère',
      startDate: new DateOnly(2026, 1, 5),
    } as const;

    expect(positionStatusOf({ alertCount: 0, held: true, vacancy }, today)).toMatchObject({
      detail: 'Depuis le 05/01/2026',
      hint: 'Détachement au ministère',
      reason: { id: 'OTHER', label: 'Autre motif' },
    });
  });
});
