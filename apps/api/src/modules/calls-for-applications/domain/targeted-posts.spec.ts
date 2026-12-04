import { headFunctionOf } from './call-for-applications-posts';
import { callPostsOf, targetedPostsOf } from './targeted-posts';

const AGEN = { codejur: 'CA  AGEN', libelle: "Cour d'appel d'Agen", typeJur: 'CA', ville_jur: 'AGEN' };
const AUCH = { codejur: 'TJ  AUCH', libelle: 'Tribunal judiciaire d’Auch', typeJur: 'TJ', ville_jur: 'AUCH' };
const MAMOUDZOU = {
  codejur: 'TSA MAMOUDZOU',
  libelle: "Tribunal supérieur d'appel de Mamoudzou",
  typeJur: 'TSA',
  ville_jur: 'MAMOUDZOU',
};
const NO_TARGET = { guidelinesAdaptedPositions: [], targetCourts: [], targetPositions: [] };

describe('headFunctionOf', () => {
  it('makes a first president the head of a court of appeal', () => {
    expect(headFunctionOf('CA')).toEqual({ id: 'FIRST_PRESIDENT', label: 'Premier président' });
  });

  it.each(['TJ', 'TPI', 'TSA'])('makes a president the head of a %s', (typeJur) => {
    expect(headFunctionOf(typeJur)).toEqual({ id: 'PRESIDENT', label: 'Président' });
  });
});

describe('targetedPostsOf', () => {
  it('targets the head of every open court for a general call, the courts of appeal first', () => {
    expect(targetedPostsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN])).toEqual({
      courts: [
        {
          adaptsGuidelines: false,
          function: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
          id: 'CA  AGEN',
          label: "Cour d'appel d'Agen",
        },
        {
          adaptsGuidelines: false,
          function: { id: 'PRESIDENT', label: 'Président' },
          id: 'TJ  AUCH',
          label: 'Tribunal judiciaire d’Auch',
        },
      ],
      positions: [],
    });
  });

  it('targets the head of the courts picked for a specific call, removed since or not, with their adaptation', () => {
    const call = {
      ...NO_TARGET,
      targetCourts: [{ ...MAMOUDZOU, adaptsGuidelines: true }],
      type: 'SPECIFIC' as const,
    };

    expect(targetedPostsOf(call, [AGEN, AUCH])).toEqual({
      courts: [
        {
          adaptsGuidelines: true,
          function: { id: 'PRESIDENT', label: 'Président' },
          id: 'TSA MAMOUDZOU',
          label: "Tribunal supérieur d'appel de Mamoudzou",
        },
      ],
      positions: [],
    });
  });

  it('targets the positions picked for a call of the Cour de cassation, from the highest, with their adaptation', () => {
    const call = {
      ...NO_TARGET,
      guidelinesAdaptedPositions: ['COUNSELLOR'] as const,
      targetPositions: ['COUNSELLOR', 'CHAMBER_PRESIDENT'] as const,
      type: 'CCASS' as const,
    };

    expect(targetedPostsOf(call, [AGEN])).toEqual({
      courts: [],
      positions: [
        { adaptsGuidelines: false, id: 'CHAMBER_PRESIDENT', label: expect.any(String) },
        { adaptsGuidelines: true, id: 'COUNSELLOR', label: expect.any(String) },
      ],
    });
  });
});

describe('callPostsOf', () => {
  const BASTIA = {
    codejur: 'CA  BASTIA',
    libelle: 'Cour d’appel de Bastia',
    typeJur: 'CA',
    ville_jur: 'BASTIA',
  };

  it('counts the applications to the head of each open court of a general call, then to a court closed since', () => {
    const applied = {
      courts: [
        { ...AUCH, applicationCount: 2 },
        { ...BASTIA, applicationCount: 1 },
      ],
      positions: [],
    };

    expect(callPostsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN], applied)).toEqual([
      {
        applicationCount: 0,
        function: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
        id: 'CA  AGEN',
        label: "Cour d'appel d'Agen",
      },
      {
        applicationCount: 2,
        function: { id: 'PRESIDENT', label: 'Président' },
        id: 'TJ  AUCH',
        label: 'Tribunal judiciaire d’Auch',
      },
      {
        applicationCount: 1,
        function: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
        id: 'CA  BASTIA',
        label: 'Cour d’appel de Bastia',
      },
    ]);
  });

  it('counts the applications to each position of a call of the Cour de cassation, then to a position removed since', () => {
    const call = { ...NO_TARGET, targetPositions: ['COUNSELLOR'] as const, type: 'CCASS' as const };
    const applied = { courts: [], positions: [{ applicationCount: 3, id: 'FIRST_PRESIDENT' as const }] };

    expect(callPostsOf(call, [AGEN], applied)).toEqual([
      { applicationCount: 0, function: null, id: 'COUNSELLOR', label: 'Conseiller' },
      { applicationCount: 3, function: null, id: 'FIRST_PRESIDENT', label: 'Premier président' },
    ]);
  });
});
