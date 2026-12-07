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
  const deposited = {
    changedAt: new Date('2026-12-01T09:00:00Z'),
    replacedAt: null,
    status: 'SUBMITTED' as const,
    submittedAt: new Date('2026-12-01T09:00:00Z'),
  };

  it('makes a withdrawn application inactive from the day of its withdrawal in Paris', () => {
    expect(
      applicationStateOf(
        {
          changedAt: new Date('2026-12-05T23:30:00Z'),
          replacedAt: new Date('2026-12-05T23:30:00Z'),
          status: 'WITHDRAWN',
          submittedAt: new Date('2026-12-01T09:00:00Z'),
        },
        null,
      ),
    ).toEqual({
      closedOn: null,
      modifiedOn: null,
      status: { id: 'INACTIVE', label: 'Inactif' },
      withdrawnOn: new DateOnly(2026, 12, 6),
    });
  });

  it('dates the last change of an active application from the sending that replaced it, in Paris', () => {
    const replacedAt = new Date('2026-12-01T23:30:00Z');

    expect(applicationStateOf({ ...deposited, changedAt: replacedAt, replacedAt }, null)).toEqual({
      closedOn: null,
      modifiedOn: new DateOnly(2026, 12, 2),
      status: { id: 'ACTIVE', label: 'Actif' },
      withdrawnOn: null,
    });
  });

  it('dates no change of an application as Fondation first received it, whatever its change on the site', () => {
    expect(applicationStateOf(deposited, null).modifiedOn).toBeNull();
  });

  it('closes an application on the nomination of its magistrat after the day of its deposit', () => {
    expect(applicationStateOf(deposited, new DateOnly(2026, 12, 2))).toEqual({
      closedOn: new DateOnly(2026, 12, 2),
      modifiedOn: null,
      status: { id: 'CLOSED', label: 'Clos' },
      withdrawnOn: null,
    });
  });

  it('leaves open an application deposited on the day of the nomination in Paris', () => {
    // already December 2 in Paris
    const submittedAt = new Date('2026-12-01T23:30:00Z');

    expect(
      applicationStateOf({ ...deposited, changedAt: submittedAt, submittedAt }, new DateOnly(2026, 12, 2)),
    ).toMatchObject({ closedOn: null, status: { id: 'ACTIVE' } });
  });

  it('keeps a withdrawn application inactive whatever the nomination of its magistrat after its deposit', () => {
    const withdrawn = {
      ...deposited,
      changedAt: new Date('2026-12-03T09:00:00Z'),
      status: 'WITHDRAWN' as const,
    };

    expect(applicationStateOf(withdrawn, new DateOnly(2026, 12, 5))).toMatchObject({
      closedOn: null,
      status: { id: 'INACTIVE' },
      withdrawnOn: new DateOnly(2026, 12, 3),
    });
  });

  it('keeps the last change of a closed application', () => {
    const replacedAt = new Date('2026-12-03T09:00:00Z');

    expect(
      applicationStateOf({ ...deposited, changedAt: replacedAt, replacedAt }, new DateOnly(2026, 12, 5)),
    ).toMatchObject({ modifiedOn: new DateOnly(2026, 12, 3), status: { id: 'CLOSED' } });
  });
});
