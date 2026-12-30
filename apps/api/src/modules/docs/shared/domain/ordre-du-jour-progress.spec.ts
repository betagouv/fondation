import { ordreDuJourProgressOf } from './ordre-du-jour-progress';

const decided = { hasAnyRapporteur: true, hasOutcome: true, isAffected: true };

describe('ordreDuJourProgressOf', () => {
  it('should be ready for a procès-verbal with an ordre du jour whose propositions are all decided and affected', () => {
    expect(ordreDuJourProgressOf([decided, decided])).toEqual({
      propositionsCount: 2,
      propositionsWithoutOutcome: 0,
      propositionsWithoutRapporteur: 0,
      propositionsWithUnpublishedRapporteur: 0,
      isReadyForProcesVerbal: true,
    });
  });

  it('should count a proposition without outcome', () => {
    expect(ordreDuJourProgressOf([decided, { ...decided, hasOutcome: false }])).toMatchObject({
      isReadyForProcesVerbal: false,
      propositionsWithoutOutcome: 1,
    });
  });

  it('should tell a proposition never affected from one affected in an unpublished version', () => {
    expect(
      ordreDuJourProgressOf([
        { hasAnyRapporteur: false, hasOutcome: true, isAffected: false },
        { hasAnyRapporteur: true, hasOutcome: true, isAffected: false },
      ]),
    ).toMatchObject({
      propositionsWithoutRapporteur: 1,
      propositionsWithUnpublishedRapporteur: 1,
      isReadyForProcesVerbal: false,
    });
  });

  it('should not be ready for a procès-verbal with an ordre du jour holding a proposition taken off its session', () => {
    expect(ordreDuJourProgressOf([decided, null])).toEqual({
      propositionsCount: 1,
      propositionsWithoutOutcome: 0,
      propositionsWithoutRapporteur: 0,
      propositionsWithUnpublishedRapporteur: 0,
      isReadyForProcesVerbal: false,
    });
  });
});
