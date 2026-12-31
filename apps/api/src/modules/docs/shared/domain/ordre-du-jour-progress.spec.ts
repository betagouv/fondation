import { ordreDuJourProgressOf } from './ordre-du-jour-progress';

const decided = { hasAnyRapporteur: true, hasIssue: true, isAffected: true };

describe('ordreDuJourProgressOf', () => {
  it('should be ready for a procès-verbal with an ordre du jour whose propositions are all decided and affected', () => {
    expect(ordreDuJourProgressOf([decided, decided])).toEqual({
      isReadyForProcesVerbal: true,
      propositionsCount: 2,
      propositionsWithoutIssue: 0,
      propositionsWithoutRapporteur: 0,
      propositionsWithUnpublishedRapporteur: 0,
    });
  });

  it('should count a proposition without issue', () => {
    expect(ordreDuJourProgressOf([decided, { ...decided, hasIssue: false }])).toMatchObject({
      isReadyForProcesVerbal: false,
      propositionsWithoutIssue: 1,
    });
  });

  it('should tell a proposition never affected from one affected in an unpublished version', () => {
    expect(
      ordreDuJourProgressOf([
        { hasAnyRapporteur: false, hasIssue: true, isAffected: false },
        { hasAnyRapporteur: true, hasIssue: true, isAffected: false },
      ]),
    ).toMatchObject({
      isReadyForProcesVerbal: false,
      propositionsWithoutRapporteur: 1,
      propositionsWithUnpublishedRapporteur: 1,
    });
  });

  it('should not be ready for a procès-verbal with an ordre du jour holding a proposition taken off its session', () => {
    expect(ordreDuJourProgressOf([decided, null])).toEqual({
      isReadyForProcesVerbal: false,
      propositionsCount: 1,
      propositionsWithoutIssue: 0,
      propositionsWithoutRapporteur: 0,
      propositionsWithUnpublishedRapporteur: 0,
    });
  });
});
