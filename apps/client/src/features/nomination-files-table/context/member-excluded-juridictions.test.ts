import { describe, expect, it } from 'vitest';

import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';

import { excludedJuridictionConflictsOf } from './member-excluded-juridictions';

const LYON = { id: 'CA  LYON', label: "Cour d'appel de Lyon" };

const honorine = { firstName: 'Honorine', id: 'honorine', lastName: 'Valrose' };

describe('excludedJuridictionConflictsOf', () => {
  it('reports the conflict the API serves for a member of the list', () => {
    const file = makeSessionNominationFile({
      content: { numeroDeDossier: 12 },
      excludedJuridictionConflicts: [{ juridiction: LYON, member: honorine }],
      id: 'file',
    });

    expect(excludedJuridictionConflictsOf(file, ['honorine'])).toEqual([
      {
        fileId: 'file',
        fileNumber: 12,
        juridiction: "Cour d'appel de Lyon",
        memberId: 'honorine',
        memberName: 'Honorine VALROSE',
      },
    ]);
  });

  it('ignores the members outside of the list', () => {
    const file = makeSessionNominationFile({
      excludedJuridictionConflicts: [{ juridiction: LYON, member: honorine }],
    });

    expect(excludedJuridictionConflictsOf(file, [])).toEqual([]);
  });

  it('names the juridiction by its code when it has no label', () => {
    const file = makeSessionNominationFile({
      excludedJuridictionConflicts: [{ juridiction: { id: LYON.id, label: null }, member: honorine }],
    });

    expect(excludedJuridictionConflictsOf(file, ['honorine']).map(({ juridiction }) => juridiction)).toEqual([
      LYON.id,
    ]);
  });
});
