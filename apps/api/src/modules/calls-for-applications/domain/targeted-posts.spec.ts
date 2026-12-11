import { headFunctionOf } from './call-for-applications-posts';
import { callPostGroupsOf, targetedPostsOf } from './targeted-posts';

const AGEN = { codejur: 'CA  AGEN', libelle: "Cour d'appel d'Agen", typeJur: 'CA', ville_jur: 'AGEN' };
const AUCH = { codejur: 'TJ  AUCH', libelle: 'Tribunal judiciaire d’Auch', typeJur: 'TJ', ville_jur: 'AUCH' };
const MAMOUDZOU = {
  codejur: 'TSA MAMOUDZOU',
  libelle: "Tribunal supérieur d'appel de Mamoudzou",
  typeJur: 'TSA',
  ville_jur: 'MAMOUDZOU',
};
const NO_TARGET = {
  guidelinesAdaptedPositions: [],
  targetCourts: [],
  targetCourtTypes: ['COURT_OF_APPEAL', 'JUDICIAL_COURT'] as const,
  targetPositions: [],
};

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

  it.each([
    [['COURT_OF_APPEAL'], ['CA  AGEN', 'TSA MAMOUDZOU']],
    [['JUDICIAL_COURT'], ['TJ  AUCH']],
  ] as const)('targets for a general call of %j only the heads of %j', (targetCourtTypes, heads) => {
    const posts = targetedPostsOf({ ...NO_TARGET, targetCourtTypes, type: 'GENERAL' }, [
      AUCH,
      AGEN,
      MAMOUDZOU,
    ]);

    expect(posts.courts.map(({ id }) => id)).toEqual(heads);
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

describe('callPostGroupsOf', () => {
  const BASTIA = {
    codejur: 'CA  BASTIA',
    libelle: 'Cour d’appel de Bastia',
    typeJur: 'CA',
    ville_jur: 'BASTIA',
  };

  it('splits the heads of the courts of a general call by function, then a court closed since in its group', () => {
    const applied = {
      courts: [
        { ...AUCH, activeApplicationCount: 2 },
        { ...BASTIA, activeApplicationCount: 0 },
      ],
      positions: [],
    };

    expect(callPostGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN, MAMOUDZOU], applied)).toEqual([
      {
        id: 'FIRST_PRESIDENT',
        label: "Premier président de cour d'appel",
        posts: [
          { activeApplicationCount: 0, id: 'CA  AGEN', label: "Premier président – Cour d'appel d'Agen" },
          {
            activeApplicationCount: 0,
            id: 'CA  BASTIA',
            label: 'Premier président – Cour d’appel de Bastia',
          },
        ],
      },
      {
        id: 'PRESIDENT',
        label: 'Président de tribunal',
        posts: [
          { activeApplicationCount: 2, id: 'TJ  AUCH', label: 'Président – Tribunal judiciaire d’Auch' },
          {
            activeApplicationCount: 0,
            id: 'TSA MAMOUDZOU',
            label: "Président – Tribunal supérieur d'appel de Mamoudzou",
          },
        ],
      },
    ]);
  });

  it('leaves out a group without any post', () => {
    const noApplication = { courts: [], positions: [] };

    expect(
      callPostGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], noApplication).map(({ id }) => id),
    ).toEqual(['FIRST_PRESIDENT']);
  });

  it('lists first the posts with an active application, each part in its own order', () => {
    const applied = {
      courts: [
        { ...AGEN, activeApplicationCount: 0 },
        { ...BASTIA, activeApplicationCount: 1 },
      ],
      positions: [],
    };

    const [firstPresidents] = callPostGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], applied);

    expect(firstPresidents!.posts.map(({ id }) => id)).toEqual(['CA  BASTIA', 'CA  AGEN']);
  });

  it('keeps one group for a call of the Cour de cassation, a position removed since applied first', () => {
    const call = { ...NO_TARGET, targetPositions: ['COUNSELLOR'] as const, type: 'CCASS' as const };
    const applied = {
      courts: [],
      positions: [{ activeApplicationCount: 3, id: 'FIRST_PRESIDENT' as const }],
    };

    expect(callPostGroupsOf(call, [AGEN], applied)).toEqual([
      {
        id: 'ALL',
        label: 'Poste',
        posts: [
          { activeApplicationCount: 3, id: 'FIRST_PRESIDENT', label: 'Premier président' },
          { activeApplicationCount: 0, id: 'COUNSELLOR', label: 'Conseiller' },
        ],
      },
    ]);
  });
});
