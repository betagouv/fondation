import { DateOnly } from '../../../utils/date-only';

import {
  activeApplicationCountsBy,
  APPLICATION_STATES,
  applicationStateOf,
  listedStatusOf,
  sortedApplications,
} from './listed-application';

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

  it('lists the earliest day of deposit first when asked, by name within a day', () => {
    const applications = [
      applicationOf('december-2', '2026-12-02T10:00:00Z', 'ABEL'),
      applicationOf('december-1-zola', '2026-12-01T09:00:00Z', 'ZOLA'),
      applicationOf('december-1-abel', '2026-12-01T10:00:00Z', 'ABEL'),
    ];

    expect(ids(sortedApplications(applications, { sortBy: 'submittedOn', sortDesc: false }))).toEqual([
      'december-1-abel',
      'december-1-zola',
      'december-2',
    ]);
  });

  it('lists by name when asked, the latest deposit first for the same magistrat', () => {
    const applications = [
      applicationOf('zola', '2026-12-03T10:00:00Z', 'ZOLA'),
      applicationOf('abel-december-1', '2026-12-01T10:00:00Z', 'ABEL'),
      applicationOf('abel-december-2', '2026-12-02T10:00:00Z', 'ABEL'),
    ];

    expect(ids(sortedApplications(applications, { sortBy: 'magistrat', sortDesc: false }))).toEqual([
      'abel-december-2',
      'abel-december-1',
      'zola',
    ]);
    expect(ids(sortedApplications(applications, { sortBy: 'magistrat', sortDesc: true }))).toEqual([
      'zola',
      'abel-december-2',
      'abel-december-1',
    ]);
  });
});

describe('activeApplicationCountsBy', () => {
  const TODAY = new DateOnly(2026, 12, 7);

  function application(post: string | null, overrides: { nominationDate?: Date; status?: 'WITHDRAWN' } = {}) {
    return {
      magistrat: { nominationDate: overrides.nominationDate ?? null },
      post,
      status: overrides.status ?? ('SUBMITTED' as const),
      submittedAt: new Date('2026-12-01T09:00:00Z'),
    };
  }

  it('counts the active applications of each key and leaves out a withdrawn one and one a nomination closed', () => {
    const applications = [
      application('grasse'),
      application('grasse'),
      application('grasse', { status: 'WITHDRAWN' }),
      application('grasse', { nominationDate: new Date('2026-12-05T00:00:00Z') }),
      application('lyon'),
      application(null),
    ];

    expect(activeApplicationCountsBy(applications, ({ post }) => post, TODAY)).toEqual(
      new Map([
        ['grasse', 2],
        ['lyon', 1],
      ]),
    );
  });
});

describe('listedStatusOf', () => {
  it('names the state alone since the column of the table names the application', () => {
    expect(APPLICATION_STATES.map(listedStatusOf)).toEqual([
      { id: 'ACTIVE', label: 'Active' },
      { id: 'INACTIVE', label: 'Retirée' },
      { id: 'CLOSED', label: 'Close' },
    ]);
  });
});

describe('applicationStateOf', () => {
  const deposited = {
    changedAt: new Date('2026-12-01T09:00:00Z'),
    replacedAt: null,
    status: 'SUBMITTED' as const,
    submittedAt: new Date('2026-12-01T09:00:00Z'),
  };
  const TODAY = new DateOnly(2026, 12, 7);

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
        TODAY,
      ),
    ).toEqual({
      closedOn: null,
      modifiedOn: null,
      status: { id: 'INACTIVE', label: 'Candidature retirée' },
      withdrawnOn: new DateOnly(2026, 12, 6),
    });
  });

  it('dates the last change of an active application from the sending that replaced it, in Paris', () => {
    const replacedAt = new Date('2026-12-01T23:30:00Z');

    expect(applicationStateOf({ ...deposited, changedAt: replacedAt, replacedAt }, null, TODAY)).toEqual({
      closedOn: null,
      modifiedOn: new DateOnly(2026, 12, 2),
      status: { id: 'ACTIVE', label: 'Candidature active' },
      withdrawnOn: null,
    });
  });

  it('dates no change of an application as Fondation first received it, whatever its change on the site', () => {
    expect(applicationStateOf(deposited, null, TODAY).modifiedOn).toBeNull();
  });

  it('closes an application on the nomination of its magistrat after the day of its deposit', () => {
    expect(applicationStateOf(deposited, new DateOnly(2026, 12, 2), TODAY)).toEqual({
      closedOn: new DateOnly(2026, 12, 2),
      modifiedOn: null,
      status: { id: 'CLOSED', label: 'Candidature close' },
      withdrawnOn: null,
    });
  });

  it('leaves open until the day after it an application whose nomination is still to come', () => {
    const nominatedOn = new DateOnly(2026, 12, 20);

    expect(applicationStateOf(deposited, nominatedOn, TODAY)).toMatchObject({
      closedOn: null,
      status: { id: 'ACTIVE' },
    });
    expect(applicationStateOf(deposited, nominatedOn, nominatedOn)).toMatchObject({
      status: { id: 'ACTIVE' },
    });
  });

  it('leaves open an application deposited on the day of the nomination in Paris', () => {
    // already December 2 in Paris
    const submittedAt = new Date('2026-12-01T23:30:00Z');

    expect(
      applicationStateOf(
        { ...deposited, changedAt: submittedAt, submittedAt },
        new DateOnly(2026, 12, 2),
        TODAY,
      ),
    ).toMatchObject({ closedOn: null, status: { id: 'ACTIVE' } });
  });

  it('keeps a withdrawn application inactive whatever the nomination of its magistrat after its deposit', () => {
    const withdrawn = {
      ...deposited,
      changedAt: new Date('2026-12-03T09:00:00Z'),
      status: 'WITHDRAWN' as const,
    };

    expect(applicationStateOf(withdrawn, new DateOnly(2026, 12, 5), TODAY)).toMatchObject({
      closedOn: null,
      status: { id: 'INACTIVE' },
      withdrawnOn: new DateOnly(2026, 12, 3),
    });
  });

  it('keeps the last change of a closed application', () => {
    const replacedAt = new Date('2026-12-03T09:00:00Z');

    expect(
      applicationStateOf(
        { ...deposited, changedAt: replacedAt, replacedAt },
        new DateOnly(2026, 12, 5),
        TODAY,
      ),
    ).toMatchObject({ modifiedOn: new DateOnly(2026, 12, 3), status: { id: 'CLOSED' } });
  });
});
