import { describe, expect, it } from 'vitest';

import { areRapporteursMissing, isAuditionMissing } from './audition-expectation.util';

const SCHEDULED = { day: 15, month: 6, year: 2029 };
const AUDITIONED = { auditionDate: null, auditionRequired: true, canScheduleAudition: true };
const TWO_RAPPORTEURS_EXPECTED = { canAffectRapporteurs: true, expectedRapporteursCount: 2 };

describe('isAuditionMissing', () => {
  it('expects an audition on an auditioned poste without a date', () => {
    expect(isAuditionMissing(AUDITIONED)).toBe(true);
  });

  it('expects nothing once the audition is scheduled', () => {
    expect(isAuditionMissing({ ...AUDITIONED, auditionDate: SCHEDULED })).toBe(false);
  });

  it('expects nothing on a poste without audition', () => {
    expect(isAuditionMissing({ ...AUDITIONED, auditionRequired: false })).toBe(false);
  });

  it('expects nothing on a proposition that no longer accepts an audition', () => {
    expect(isAuditionMissing({ ...AUDITIONED, canScheduleAudition: false })).toBe(false);
  });
});

describe('areRapporteursMissing', () => {
  it('expects a second rapporteur when the poste asks for two', () => {
    expect(areRapporteursMissing(TWO_RAPPORTEURS_EXPECTED, 1)).toBe(true);
  });

  it('expects nothing once the expected rapporteurs are affected', () => {
    expect(areRapporteursMissing(TWO_RAPPORTEURS_EXPECTED, 2)).toBe(false);
  });

  it('expects nothing on a poste carrying no expectation', () => {
    expect(areRapporteursMissing({ ...TWO_RAPPORTEURS_EXPECTED, expectedRapporteursCount: null }, 0)).toBe(
      false,
    );
  });

  it('expects nothing on a proposition that no longer accepts an affectation', () => {
    expect(areRapporteursMissing({ ...TWO_RAPPORTEURS_EXPECTED, canAffectRapporteurs: false }, 0)).toBe(
      false,
    );
  });
});
