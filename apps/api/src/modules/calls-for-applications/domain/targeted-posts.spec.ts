import { DateOnly } from '../../../utils/date-only';

import { headFunctionOf } from './call-for-applications-posts';
import { appliedPostsOf, callPostGroupsOf, callSheetGroupsOf, targetedPostsOf } from './targeted-posts';

const AGEN = { codejur: 'CA  AGEN', libelle: "Cour d'appel d'Agen", typeJur: 'CA', ville_jur: 'AGEN' };
const AUCH = { codejur: 'TJ  AUCH', libelle: 'Tribunal judiciaire d’Auch', typeJur: 'TJ', ville_jur: 'AUCH' };
const MAMOUDZOU = {
  codejur: 'TSA MAMOUDZOU',
  libelle: "Tribunal supérieur d'appel de Mamoudzou",
  typeJur: 'TSA',
  ville_jur: 'MAMOUDZOU',
};
const NO_TARGET = {
  targetJuridictions: [],
  targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] as const,
  targetPositions: [],
};

const COUNSELLOR = {
  adaptsGuidelines: false,
  chamber: null,
  id: 'counsellor',
  position: 'COUNSELLOR',
  precision: null,
  profiled: false,
  profiledPostId: null,
} as const;
const SOCIAL_CHAMBER_PRESIDENT = {
  ...COUNSELLOR,
  chamber: 'SOCIAL',
  id: 'social-chamber-president',
  position: 'CHAMBER_PRESIDENT',
} as const;

describe('headFunctionOf', () => {
  it("makes a first president the head of a cour d'appel", () => {
    expect(headFunctionOf('CA')).toEqual({ id: 'FIRST_PRESIDENT', label: 'Premier président' });
  });

  it.each(['TJ', 'TPI', 'TSA'])('makes a president the head of a %s', (typeJur) => {
    expect(headFunctionOf(typeJur)).toEqual({ id: 'PRESIDENT', label: 'Président' });
  });
});

describe('targetedPostsOf', () => {
  it("targets the head of every open juridiction for a general call, the cours d'appel first", () => {
    expect(targetedPostsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN])).toEqual({
      juridictions: [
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
    [['COUR_D_APPEL'], ['CA  AGEN', 'TSA MAMOUDZOU']],
    [['TRIBUNAL_JUDICIAIRE'], ['TJ  AUCH']],
  ] as const)('targets for a general call of %j only the heads of %j', (targetJuridictionTypes, heads) => {
    const posts = targetedPostsOf({ ...NO_TARGET, targetJuridictionTypes, type: 'GENERAL' }, [
      AUCH,
      AGEN,
      MAMOUDZOU,
    ]);

    expect(posts.juridictions.map(({ id }) => id)).toEqual(heads);
  });

  it('targets the head of the juridictions picked for a specific call, removed since or not, with their adaptation', () => {
    const call = {
      ...NO_TARGET,
      targetJuridictions: [{ ...MAMOUDZOU, adaptsGuidelines: true }],
      type: 'SPECIFIC' as const,
    };

    expect(targetedPostsOf(call, [AGEN, AUCH])).toEqual({
      juridictions: [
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

  it('targets the posts picked for a call of the Cour de cassation from the highest with their adaptation and precision', () => {
    const call = {
      ...NO_TARGET,
      targetPositions: [
        { ...COUNSELLOR, adaptsGuidelines: true, precision: 'SRI', profiled: true },
        SOCIAL_CHAMBER_PRESIDENT,
      ],
      type: 'CCASS' as const,
    };

    expect(targetedPostsOf(call, [AGEN])).toEqual({
      juridictions: [],
      positions: [
        {
          adaptsGuidelines: false,
          chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
          id: 'social-chamber-president',
          label: 'Président de la chambre sociale',
          position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
          precision: null,
        },
        {
          adaptsGuidelines: true,
          chamber: null,
          id: 'counsellor',
          label: 'Conseiller (profilé)',
          position: { id: 'COUNSELLOR', label: 'Conseiller' },
          precision: 'SRI',
        },
      ],
    });
  });
});

describe('appliedPostsOf', () => {
  const TODAY = DateOnly.fromString('2026-12-18', 'yyyy-MM-dd');
  const SUBMITTED = {
    juridictionId: null,
    magistrat: { nominationDate: null },
    position: null,
    positionChamber: null,
    positionPrecision: null,
    positionProfiled: null,
    status: 'SUBMITTED',
    submittedAt: new Date('2026-12-01T10:00:00Z'),
    targetPositionId: null,
  } as const;
  const onJuridiction = (juridictionId: string) => ({ ...SUBMITTED, juridictionId });

  it('counts the active applications of each juridiction, leaving out the withdrawn and the closed ones', () => {
    const closed = { ...onJuridiction(AUCH.codejur), magistrat: { nominationDate: new Date('2026-12-10') } };
    const withdrawn = { ...onJuridiction(AUCH.codejur), status: 'WITHDRAWN' as const };

    expect(
      appliedPostsOf(
        [onJuridiction(AUCH.codejur), closed, withdrawn, onJuridiction(AGEN.codejur)],
        [AGEN, AUCH],
        TODAY,
      ).juridictions,
    ).toEqual([
      { ...AGEN, activeApplicationCount: 1 },
      { ...AUCH, activeApplicationCount: 1 },
    ]);
  });

  it('keeps a post of the Cour de cassation as its applications recorded it, without any active one when all were withdrawn', () => {
    const removed = {
      ...SUBMITTED,
      position: 'CHAMBER_PRESIDENT' as const,
      positionChamber: 'CRIMINAL' as const,
      status: 'WITHDRAWN' as const,
      targetPositionId: 'removed',
    };

    expect(appliedPostsOf([removed, removed], [], TODAY)).toEqual({
      juridictions: [],
      positions: [
        {
          activeApplicationCount: 0,
          chamber: 'CRIMINAL',
          id: 'removed',
          position: 'CHAMBER_PRESIDENT',
          precision: null,
          profiled: false,
        },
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

  it('splits the heads of the juridictions of a general call by function, then a juridiction closed since in its group', () => {
    const applied = {
      juridictions: [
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
          {
            activeApplicationCount: 0,
            hasApplications: false,
            id: 'CA  AGEN',
            label: "Premier président - Cour d'appel d'Agen",
            shortLabel: "Cour d'appel d'Agen",
          },
          {
            activeApplicationCount: 0,
            hasApplications: true,
            id: 'CA  BASTIA',
            label: 'Premier président - Cour d’appel de Bastia',
            shortLabel: 'Cour d’appel de Bastia',
          },
        ],
      },
      {
        id: 'PRESIDENT',
        label: 'Président de tribunal',
        posts: [
          {
            activeApplicationCount: 2,
            hasApplications: true,
            id: 'TJ  AUCH',
            label: 'Président - Tribunal judiciaire d’Auch',
            shortLabel: 'Tribunal judiciaire d’Auch',
          },
          {
            activeApplicationCount: 0,
            hasApplications: false,
            id: 'TSA MAMOUDZOU',
            label: "Président - Tribunal supérieur d'appel de Mamoudzou",
            shortLabel: "Tribunal supérieur d'appel de Mamoudzou",
          },
        ],
      },
    ]);
  });

  it('splits by function the heads of the juridictions of a specific call and one removed since', () => {
    const call = {
      ...NO_TARGET,
      targetJuridictions: [AUCH, AGEN].map((juridiction) => ({ ...juridiction, adaptsGuidelines: false })),
      type: 'SPECIFIC' as const,
    };
    const applied = { juridictions: [{ ...BASTIA, activeApplicationCount: 1 }], positions: [] };

    expect(
      callPostGroupsOf(call, [], applied).map(({ id, posts }) => ({
        id,
        posts: posts.map((post) => post.id),
      })),
    ).toEqual([
      { id: 'FIRST_PRESIDENT', posts: ['CA  BASTIA', 'CA  AGEN'] },
      { id: 'PRESIDENT', posts: ['TJ  AUCH'] },
    ]);
  });

  it('leaves out a group without any post', () => {
    const noApplication = { juridictions: [], positions: [] };

    expect(
      callPostGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], noApplication).map(({ id }) => id),
    ).toEqual(['FIRST_PRESIDENT']);
  });

  it('lists first the posts with an active application, each part in its own order', () => {
    const applied = {
      juridictions: [
        { ...AGEN, activeApplicationCount: 0 },
        { ...BASTIA, activeApplicationCount: 1 },
      ],
      positions: [],
    };

    const [firstPresidents] = callPostGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], applied);

    expect(firstPresidents!.posts.map(({ id }) => id)).toEqual(['CA  BASTIA', 'CA  AGEN']);
  });

  it('keeps one group for a call of the Cour de cassation with a post removed since applied first under what it was', () => {
    const call = { ...NO_TARGET, targetPositions: [COUNSELLOR], type: 'CCASS' as const };
    const applied = {
      juridictions: [],
      positions: [
        {
          activeApplicationCount: 3,
          chamber: 'CRIMINAL',
          id: 'removed',
          position: 'CHAMBER_PRESIDENT',
          precision: null,
          profiled: false,
        },
      ] as const,
    };

    expect(callPostGroupsOf(call, [AGEN], applied)).toEqual([
      {
        id: 'ALL',
        label: 'Poste',
        posts: [
          {
            activeApplicationCount: 3,
            hasApplications: true,
            id: 'removed',
            label: 'Président de la chambre criminelle',
            shortLabel: 'Président de la chambre criminelle',
          },
          {
            activeApplicationCount: 0,
            hasApplications: false,
            id: 'counsellor',
            label: 'Conseiller',
            shortLabel: 'Conseiller',
          },
        ],
      },
    ]);
  });

  it('names each profiled post with its precision whether the call still targets it or not', () => {
    const profiled = (id: string, precision: string) => ({ ...COUNSELLOR, id, precision, profiled: true });
    const call = {
      ...NO_TARGET,
      targetPositions: [
        profiled('documentation', 'affecté au service de documentation'),
        profiled('parquet', 'affecté au parquet général'),
      ],
      type: 'CCASS' as const,
    };
    const applied = {
      juridictions: [],
      positions: [{ ...profiled('removed', 'chargé de mission'), activeApplicationCount: 1 }],
    };

    expect(callPostGroupsOf(call, [], applied)[0]!.posts.map(({ label }) => label)).toEqual([
      'Conseiller (profilé) - chargé de mission',
      'Conseiller (profilé) - affecté au service de documentation',
      'Conseiller (profilé) - affecté au parquet général',
    ]);
  });
});

describe('callSheetGroupsOf', () => {
  const targetJuridictions = [AUCH, AGEN].map((juridiction) => ({ ...juridiction, adaptsGuidelines: false }));
  const applied = { juridictions: [{ ...AUCH, activeApplicationCount: 1 }], positions: [] };

  it('keeps the posts of a specific call in one group with the active applications first', () => {
    const groups = callSheetGroupsOf({ ...NO_TARGET, targetJuridictions, type: 'SPECIFIC' }, [], applied);

    expect(groups.map(({ id, posts }) => ({ id, posts: posts.map((post) => post.id) }))).toEqual([
      { id: 'ALL', posts: ['TJ  AUCH', 'CA  AGEN'] },
    ]);
  });

  it('keeps a juridiction removed from a specific call after those it still targets', () => {
    const groups = callSheetGroupsOf(
      { ...NO_TARGET, targetJuridictions: [{ ...AUCH, adaptsGuidelines: false }], type: 'SPECIFIC' },
      [],
      {
        juridictions: [AGEN, AUCH].map((juridiction) => ({ ...juridiction, activeApplicationCount: 1 })),
        positions: [],
      },
    );

    expect(groups.map(({ posts }) => posts.map((post) => post.id))).toEqual([['TJ  AUCH', 'CA  AGEN']]);
  });

  it('splits a general call as its page does', () => {
    const groups = callSheetGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN], applied);

    expect(groups.map(({ id }) => id)).toEqual(['FIRST_PRESIDENT', 'PRESIDENT']);
  });
});
