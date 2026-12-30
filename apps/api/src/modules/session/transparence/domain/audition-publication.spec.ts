import { PublishableAuditions } from './audition-publication';
import { SessionTransparence, SessionTransparenceAuditionsPublished } from './session-transparence';

const AT_NINE = { date: { day: 12, month: 12, year: 2028 }, time: { hours: 9, minutes: 30, seconds: 0 } };
const AT_TEN = { date: { day: 12, month: 12, year: 2028 }, time: { hours: 10, minutes: 0, seconds: 0 } };

function auditions(
  props: Partial<Pick<PublishableAuditions, 'observants' | 'propositions'>> = {},
): PublishableAuditions {
  return PublishableAuditions.from({
    observants: props.observants ?? new Map([['magistrat-1', AT_TEN]]),
    propositions: props.propositions ?? new Map([['proposition-1', { audition: AT_NINE, requested: true }]]),
  });
}

function session() {
  return SessionTransparence.from({
    formation: 'SIEGE',
    id: 'session-id',
    propositions: [],
    version: null,
  });
}

describe('PublishableAuditions.equals', () => {
  it('matches two identical states', () => {
    expect(auditions().equals(auditions())).toBe(true);
  });

  it('tells a moved audition apart', () => {
    const moved = auditions({
      propositions: new Map([['proposition-1', { audition: AT_TEN, requested: true }]]),
    });

    expect(auditions().equals(moved)).toBe(false);
  });

  it('tells a dismissed audition apart', () => {
    const dismissed = auditions({
      propositions: new Map([['proposition-1', { audition: null, requested: false }]]),
    });

    expect(auditions().equals(dismissed)).toBe(false);
  });

  it('ignores an audition request, which reaches the membres without a publication', () => {
    const requested = auditions({
      propositions: new Map([
        ['proposition-1', { audition: AT_NINE, requested: true }],
        ['proposition-2', { audition: null, requested: true }],
      ]),
    });

    expect(auditions().equals(requested)).toBe(true);
  });

  it('tells an added observant apart', () => {
    const added = auditions({
      observants: new Map([
        ['magistrat-1', AT_TEN],
        ['magistrat-2', AT_NINE],
      ]),
    });

    expect(auditions().equals(added)).toBe(false);
  });
});

describe('PublishableAuditions.waitsForAFirstPublication', () => {
  it('waits once a proposed magistrat or an observant is scheduled', () => {
    expect(auditions({ observants: new Map() }).waitsForAFirstPublication()).toBe(true);
    expect(auditions({ propositions: new Map() }).waitsForAFirstPublication()).toBe(true);
  });

  it('does not wait while the auditions are only requested', () => {
    const requested = auditions({
      observants: new Map(),
      propositions: new Map([['proposition-1', { audition: null, requested: true }]]),
    });

    expect(requested.waitsForAFirstPublication()).toBe(false);
  });
});

describe('SessionTransparence.publishAuditions', () => {
  it('publishes the auditions a first time', () => {
    const transparence = session();

    transparence.publishAuditions({
      auditions: auditions(),
      impersonatorId: null,
      lastPublished: null,
      userId: 'user-id',
    });

    expect(transparence.messages).toEqual([
      new SessionTransparenceAuditionsPublished('session-id', auditions(), 'user-id', null),
    ]);
  });

  it('publishes nothing when nothing changed since the last publication', () => {
    const transparence = session();

    transparence.publishAuditions({
      auditions: auditions(),
      impersonatorId: null,
      lastPublished: auditions(),
      userId: 'user-id',
    });

    expect(transparence.messages).toEqual([]);
  });
});
