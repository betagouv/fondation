import { DateOnly } from '../../../utils/date-only';

import {
  ObservantAudition,
  ObservantAuditionScheduled,
  ObservantAuditionUnscheduled,
} from './observant-audition';

const auditionDateTime = { date: new DateOnly(2028, 12, 12), time: { hours: 12, minutes: 30, seconds: 0 } };
const AUTHOR = { impersonatorId: null, userId: 'user-1' };
const OPEN_PROPOSITION = { allowsAudition: true, isLocked: false };
const CLOSED_PROPOSITION = { allowsAudition: false, isLocked: false };
const LOCKED_PROPOSITION = { allowsAudition: true, isLocked: true };

function audition(observedPropositions: readonly { allowsAudition: boolean; isLocked: boolean }[]) {
  return ObservantAudition.from({
    magistratId: 'magistrat-1',
    observedPropositions,
    sessionId: 'session-1',
  });
}

describe('ObservantAudition', () => {
  it('schedules the audition while one observed proposition is still being processed', () => {
    const observantAudition = audition([CLOSED_PROPOSITION, OPEN_PROPOSITION]);

    observantAudition.schedule({ auditionDateTime, ...AUTHOR });

    expect(observantAudition.messages).toEqual([
      new ObservantAuditionScheduled('session-1', 'magistrat-1', auditionDateTime, 'user-1', null),
    ]);
  });

  it.each([
    { propositions: [CLOSED_PROPOSITION], reason: 'FINAL_OUTCOME' },
    { propositions: [LOCKED_PROPOSITION], reason: 'LOCKED' },
    { propositions: [CLOSED_PROPOSITION, LOCKED_PROPOSITION], reason: 'NOT_IN_PROGRESS' },
  ])('refuses the audition with the reason $reason', ({ propositions, reason }) => {
    const observantAudition = audition(propositions);

    expect(() => observantAudition.schedule({ auditionDateTime, ...AUTHOR })).toThrow(
      expect.objectContaining({ magistratId: 'magistrat-1', reason }),
    );
  });

  it('unschedules the audition whatever the observed propositions', () => {
    const observantAudition = audition([CLOSED_PROPOSITION]);

    observantAudition.unschedule(AUTHOR);

    expect(observantAudition.messages).toEqual([
      new ObservantAuditionUnscheduled('session-1', 'magistrat-1', 'user-1', null),
    ]);
  });
});
