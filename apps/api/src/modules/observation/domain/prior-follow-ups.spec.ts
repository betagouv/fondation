import { DateOnly } from '../../../utils/date-only';

import type { ObservationFollowUpEnum } from './observation-follow-up';
import { priorFollowUps } from './prior-follow-ups';

const session = (id: string, date: string) => ({ date: DateOnly.fromUtcDate(new Date(date)), id });

const march = session('march', '2026-03-02');
const june = session('june', '2026-06-01');

// received a week after the publication of its session, unless told otherwise
const observation = (
  followUp: ObservationFollowUpEnum | null,
  observed: { date: DateOnly; id: string },
  dateReception = observed.date.plusDays(7).toDate(),
) => ({ dateReception, followUp, session: observed });

describe('priorFollowUps', () => {
  it('keeps the follow-ups of the latest bloc before the session of the dossier', () => {
    const january = session('january', '2026-01-05');

    const followUps = priorFollowUps({
      observations: [observation('REFERENCE', january), observation('ALERT', march)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });

  it('ignores the observations made in the session of the dossier itself', () => {
    const followUps = priorFollowUps({
      observations: [observation('REFERENCE', march), observation('ALERT', june)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE']);
  });

  it('gives each follow-up of the bloc once, Recommandation then Signalement then Digne d’intérêt', () => {
    const followUps = priorFollowUps({
      observations: [
        observation('INTERESTING', march),
        observation('ALERT', march),
        observation('REFERENCE', march),
        observation('ALERT', march),
      ],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT', 'INTERESTING']);
  });

  it('gives nothing when the latest bloc has no follow-up, whatever an older bloc got', () => {
    const january = session('january', '2026-01-05');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', january), observation(null, march)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual([]);
  });

  it('gathers the follow-ups of the two sessions published the same day', () => {
    const siege = session('march-siege', '2026-03-02');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march), observation('REFERENCE', siege)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT']);
  });

  it('gives nothing once the magistrat got an avis on a proposition made in between', () => {
    const april = session('april', '2026-04-01');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march)],
      propositions: [{ outcome: 'VALIDATED', session: april }],
      session: june,
    });

    expect(followUps).toEqual([]);
  });

  it('keeps the follow-ups when the proposition made in between got a sursis à statuer', () => {
    const april = session('april', '2026-04-01');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march)],
      propositions: [{ outcome: 'SUSPENDED', session: april }],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });

  it('gives nothing while the proposition made in between waits for a complément DSJ', () => {
    const april = session('april', '2026-04-01');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march)],
      propositions: [{ outcome: 'WAITING_DSJ', session: april }],
      session: june,
    });

    expect(followUps).toEqual([]);
  });

  it('keeps the follow-ups despite a proposition in the session of the bloc itself', () => {
    const followUps = priorFollowUps({
      observations: [observation('ALERT', march)],
      propositions: [{ outcome: 'VALIDATED', session: march }],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });

  it('keeps the follow-ups despite a proposition in the other session published the same day', () => {
    const siege = session('march-siege', '2026-03-02');
    const dayBefore = march.date.plusDays(-1).toDate();

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march, dayBefore), observation('REFERENCE', siege, dayBefore)],
      propositions: [{ outcome: 'VALIDATED', session: siege }],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT']);
  });

  it('leaves out the propositions from the session of the dossier on, its own included', () => {
    const september = session('september', '2026-09-01');

    const followUps = priorFollowUps({
      observations: [observation('ALERT', march)],
      propositions: [
        { outcome: null, session: june },
        { outcome: 'VALIDATED', session: september },
      ],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });
});
