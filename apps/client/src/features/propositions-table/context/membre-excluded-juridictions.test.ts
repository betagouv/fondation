import { describe, expect, it } from 'vitest';

import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';

import { excludedJuridictionConflictsOf } from './membre-excluded-juridictions';

const LYON = { id: 'CA  LYON', label: "Cour d'appel de Lyon" };

const honorine = { firstName: 'Honorine', id: 'honorine', lastName: 'Valrose' };

describe('excludedJuridictionConflictsOf', () => {
  it('reports the conflict the API serves for a membre of the list', () => {
    const proposition = makeSessionProposition({
      content: { numeroDeProposition: 12 },
      excludedJuridictionConflicts: [{ juridiction: LYON, membre: honorine }],
      id: 'proposition-1',
    });

    expect(excludedJuridictionConflictsOf(proposition, ['honorine'])).toEqual([
      {
        juridiction: "Cour d'appel de Lyon",
        membreId: 'honorine',
        membreName: 'Honorine VALROSE',
        propositionId: 'proposition-1',
        propositionNumber: 12,
      },
    ]);
  });

  it('ignores the membres outside of the list', () => {
    const proposition = makeSessionProposition({
      excludedJuridictionConflicts: [{ juridiction: LYON, membre: honorine }],
    });

    expect(excludedJuridictionConflictsOf(proposition, [])).toEqual([]);
  });

  it('names the juridiction by its code when it has no label', () => {
    const proposition = makeSessionProposition({
      excludedJuridictionConflicts: [{ juridiction: { id: LYON.id, label: null }, membre: honorine }],
    });

    expect(
      excludedJuridictionConflictsOf(proposition, ['honorine']).map(({ juridiction }) => juridiction),
    ).toEqual([LYON.id]);
  });
});
