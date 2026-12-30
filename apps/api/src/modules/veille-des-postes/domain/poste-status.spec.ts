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
        posteStatusOf(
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
  ] as const)('gives the poste %j the status %s', (poste, status) => {
    expect(posteStatusOf(poste, today).id).toBe(status);
  });

  it('keeps a declared vacancy over the alerts', () => {
    const vacancy = { reason: 'DEATH', reasonDetail: null, startDate: new DateOnly(2026, 1, 5) } as const;

    expect(posteStatusOf({ alertCount: 2, held: true, vacancy }, today).id).toBe('VACANT');
  });

  it('shows the detail of another reason on hover', () => {
    const vacancy = {
      reason: 'OTHER',
      reasonDetail: 'Détachement au ministère',
      startDate: new DateOnly(2026, 1, 5),
    } as const;

    expect(posteStatusOf({ alertCount: 0, held: true, vacancy }, today)).toMatchObject({
      detail: 'Depuis le 05/01/2026',
      hint: 'Détachement au ministère',
      reason: { id: 'OTHER', label: 'Autre motif' },
    });
  });
});
