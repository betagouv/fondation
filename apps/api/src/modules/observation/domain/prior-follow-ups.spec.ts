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
  followUpComment: string | null = null,
) => ({ dateReception, followUp, followUpComment, session: observed });

const values = (props: Parameters<typeof priorFollowUps>[0]) =>
  priorFollowUps(props).map(({ value }) => value);

describe('priorFollowUps', () => {
  it('gives each follow-up its distinct comments, in the order the observations were received', () => {
    const received = (day: number) => march.date.plusDays(day).toDate();

    const followUps = priorFollowUps({
      observations: [
        observation('ALERT', march, received(9), 'Second signalement'),
        observation('ALERT', march, received(7), 'Premier signalement'),
        observation('ALERT', march, received(8), 'Second signalement'),
        observation('REFERENCE', march, received(7), '  '),
        observation('REFERENCE', march, received(8)),
      ],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual([
      { comments: [], value: 'REFERENCE' },
      { comments: ['Premier signalement', 'Second signalement'], value: 'ALERT' },
    ]);
  });

  it('gathers the follow-ups of every bloc before the session of the proposition', () => {
    const january = session('january', '2026-01-05');

    const followUps = values({
      observations: [observation('ALERT', january), observation('REFERENCE', march)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT']);
  });

  it('gathers the comments of a follow-up given in several blocs', () => {
    const january = session('january', '2026-01-05');

    const followUps = priorFollowUps({
      observations: [
        observation('ALERT', march, undefined, 'En mars'),
        observation('ALERT', january, undefined, 'En janvier'),
      ],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual([{ comments: ['En janvier', 'En mars'], value: 'ALERT' }]);
  });

  it('ignores the observations made in the session of the proposition itself', () => {
    const followUps = values({
      observations: [observation('REFERENCE', march), observation('ALERT', june)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE']);
  });

  it('gives each follow-up of the bloc once, Recommandation then Signalement then Digne d’intérêt', () => {
    const followUps = values({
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

  it('keeps the follow-ups of an older bloc when the latest has none yet', () => {
    const january = session('january', '2026-01-05');

    const followUps = values({
      observations: [observation('ALERT', january), observation(null, march)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });

  it('gathers the follow-ups of the two sessions published the same day', () => {
    const siege = session('march-siege', '2026-03-02');

    const followUps = values({
      observations: [observation('ALERT', march), observation('REFERENCE', siege)],
      propositions: [],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT']);
  });

  it('gives nothing once the magistrat got an avis favorable on a proposition made in between', () => {
    const april = session('april', '2026-04-01');

    const followUps = values({
      observations: [observation('ALERT', march)],
      propositions: [{ issue: 'AVIS_CONFORME_OU_FAVORABLE', session: april }],
      session: june,
    });

    expect(followUps).toEqual([]);
  });

  it('keeps only the blocs made after the nomination', () => {
    const january = session('january', '2026-01-05');
    const april = session('april', '2026-04-01');
    const may = session('may', '2026-05-04');

    const followUps = values({
      observations: [observation('ALERT', january), observation('REFERENCE', may)],
      propositions: [{ issue: 'AVIS_CONFORME_OU_FAVORABLE', session: april }],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE']);
  });

  it.each([
    'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    'SURSIS_A_STATUER',
    'RETRAIT',
    'DESISTEMENT',
    'ATTENTE_COMPLEMENT_DSJ',
    null,
  ] as const)(
    'keeps the follow-ups when the proposition made in between did not nominate the magistrat (%s)',
    (issue) => {
      const april = session('april', '2026-04-01');

      const followUps = values({
        observations: [observation('ALERT', march)],
        propositions: [{ issue, session: april }],
        session: june,
      });

      expect(followUps).toEqual(['ALERT']);
    },
  );

  it('keeps the follow-ups despite a proposition in the session of the bloc itself', () => {
    const followUps = values({
      observations: [observation('ALERT', march)],
      propositions: [{ issue: 'AVIS_CONFORME_OU_FAVORABLE', session: march }],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });

  it('keeps the follow-ups despite a proposition in the other session published the same day', () => {
    const siege = session('march-siege', '2026-03-02');
    const dayBefore = march.date.plusDays(-1).toDate();

    const followUps = values({
      observations: [observation('ALERT', march, dayBefore), observation('REFERENCE', siege, dayBefore)],
      propositions: [{ issue: 'AVIS_CONFORME_OU_FAVORABLE', session: siege }],
      session: june,
    });

    expect(followUps).toEqual(['REFERENCE', 'ALERT']);
  });

  it('leaves out the propositions from the session of the proposition on, its own included', () => {
    const september = session('september', '2026-09-01');

    const followUps = values({
      observations: [observation('ALERT', march)],
      propositions: [
        { issue: 'AVIS_CONFORME_OU_FAVORABLE', session: june },
        { issue: 'AVIS_CONFORME_OU_FAVORABLE', session: september },
      ],
      session: june,
    });

    expect(followUps).toEqual(['ALERT']);
  });
});
