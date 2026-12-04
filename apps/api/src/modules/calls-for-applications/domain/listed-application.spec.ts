import { DateOnly } from '../../../utils/date-only';

import { applicationStateOf, sortedApplications } from './listed-application';

function applicationOf(id: string, submittedAt: string, lastName = 'MARTIN', firstName = 'Claire') {
  return { id, magistrat: { firstName, lastName }, submittedAt: new Date(submittedAt) };
}

const ids = (applications: readonly { id: string }[]) => applications.map(({ id }) => id);

describe('sortedApplications', () => {
  it('lists the latest day of deposit in Paris first, whatever the hour', () => {
    const applications = [
      // deposited earlier the same day than ZOLA: listed before by name, not after by hour
      applicationOf('december-1-morning', '2026-12-01T08:00:00Z', 'ABEL'),
      applicationOf('december-1-night', '2026-12-01T22:30:00Z', 'ZOLA'),
      // already December 2 in Paris
      applicationOf('december-2', '2026-12-01T23:30:00Z', 'ZOLA'),
    ];

    expect(ids(sortedApplications(applications))).toEqual([
      'december-2',
      'december-1-morning',
      'december-1-night',
    ]);
  });

  it('lists the deposits of the same day by last name then first name, accents read as in French', () => {
    const applications = [
      applicationOf('ezra', '2026-12-01T11:00:00Z', 'EZRA'),
      applicationOf('eluard-paul', '2026-12-01T10:00:00Z', 'ÉLUARD', 'Paul'),
      applicationOf('eluard-nush', '2026-12-01T09:00:00Z', 'Eluard', 'Nush'),
    ];

    expect(ids(sortedApplications(applications))).toEqual(['eluard-nush', 'eluard-paul', 'ezra']);
  });

  it('keeps the same order from one page to the next between namesakes deposited the same day', () => {
    const applications = [
      applicationOf('b', '2026-12-01T10:00:00Z'),
      applicationOf('a', '2026-12-01T09:00:00Z'),
    ];

    expect(ids(sortedApplications(applications))).toEqual(['a', 'b']);
  });
});

describe('applicationStateOf', () => {
  it('makes a withdrawn application inactive from the day of its withdrawal in Paris', () => {
    expect(
      applicationStateOf({
        changedAt: new Date('2026-12-05T23:30:00Z'),
        status: 'WITHDRAWN',
        submittedAt: new Date('2026-12-01T09:00:00Z'),
      }),
    ).toEqual({
      modifiedOn: null,
      status: { id: 'INACTIVE', label: 'Inactif' },
      withdrawnOn: new DateOnly(2026, 12, 6),
    });
  });

  it('dates the last change of an active application, even made on the day of its deposit', () => {
    expect(
      applicationStateOf({
        changedAt: new Date('2026-12-01T17:00:00Z'),
        status: 'SUBMITTED',
        submittedAt: new Date('2026-12-01T09:00:00Z'),
      }),
    ).toEqual({
      modifiedOn: new DateOnly(2026, 12, 1),
      status: { id: 'ACTIVE', label: 'Actif' },
      withdrawnOn: null,
    });
  });

  it('dates no change of an application still as deposited', () => {
    const depositedAt = new Date('2026-12-01T09:00:00Z');

    expect(
      applicationStateOf({ changedAt: depositedAt, status: 'SUBMITTED', submittedAt: depositedAt })
        .modifiedOn,
    ).toBeNull();
  });
});
