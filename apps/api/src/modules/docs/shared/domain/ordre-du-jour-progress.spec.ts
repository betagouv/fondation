import { ordreDuJourProgressOf } from './ordre-du-jour-progress';

const decided = { hasAnyRapporteur: true, hasOutcome: true, isAffected: true };

describe('ordreDuJourProgressOf', () => {
  it('should report an ordre du jour whose files are all decided and affected', () => {
    expect(ordreDuJourProgressOf([decided, decided])).toEqual({
      filesCount: 2,
      filesWithUnpublishedRapporteur: 0,
      filesWithoutOutcome: 0,
      filesWithoutRapporteur: 0,
      isReportable: true,
    });
  });

  it('should count a file without outcome', () => {
    expect(ordreDuJourProgressOf([decided, { ...decided, hasOutcome: false }])).toMatchObject({
      filesWithoutOutcome: 1,
      isReportable: false,
    });
  });

  it('should tell a file never affected from one affected in an unpublished version', () => {
    expect(
      ordreDuJourProgressOf([
        { hasAnyRapporteur: false, hasOutcome: true, isAffected: false },
        { hasAnyRapporteur: true, hasOutcome: true, isAffected: false },
      ]),
    ).toMatchObject({ filesWithUnpublishedRapporteur: 1, filesWithoutRapporteur: 1, isReportable: false });
  });

  it('should not report an ordre du jour holding a file taken off its session', () => {
    expect(ordreDuJourProgressOf([decided, null])).toEqual({
      filesCount: 1,
      filesWithUnpublishedRapporteur: 0,
      filesWithoutOutcome: 0,
      filesWithoutRapporteur: 0,
      isReportable: false,
    });
  });
});
