import { DateOnly } from '../../../utils/date-only';

import { headFonctionOf } from './appel-a-candidatures-postes';
import { appliedPostesOf, appelPosteGroupsOf, appelSheetGroupsOf, targetedPostesOf } from './targeted-postes';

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
  targetPostes: [],
};

const CONSEILLER = {
  adaptsLignesDirectricesDeGestion: false,
  chambre: null,
  fonction: 'CONSEILLER',
  id: 'conseiller',
  posteProfileId: null,
  precision: null,
  profiled: false,
} as const;
const PRESIDENT_CHAMBRE_SOCIALE = {
  ...CONSEILLER,
  chambre: 'SOCIALE',
  fonction: 'PRESIDENT_DE_CHAMBRE',
  id: 'social-chambre-president',
} as const;

describe('headFonctionOf', () => {
  it("makes a premier président the head of a cour d'appel", () => {
    expect(headFonctionOf('CA')).toEqual({ id: 'PREMIER_PRESIDENT', label: 'Premier président' });
  });

  it.each(['TJ', 'TPI', 'TSA'])('makes a president the head of a %s', (typeJur) => {
    expect(headFonctionOf(typeJur)).toEqual({ id: 'PRESIDENT', label: 'Président' });
  });
});

describe('targetedPostesOf', () => {
  it("targets the head of every open juridiction for a general appel, the cours d'appel first", () => {
    expect(targetedPostesOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN])).toEqual({
      juridictions: [
        {
          adaptsLignesDirectricesDeGestion: false,
          fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' },
          id: 'CA  AGEN',
          label: "Cour d'appel d'Agen",
        },
        {
          adaptsLignesDirectricesDeGestion: false,
          fonction: { id: 'PRESIDENT', label: 'Président' },
          id: 'TJ  AUCH',
          label: 'Tribunal judiciaire d’Auch',
        },
      ],
      postes: [],
    });
  });

  it.each([
    [['COUR_D_APPEL'], ['CA  AGEN', 'TSA MAMOUDZOU']],
    [['TRIBUNAL_JUDICIAIRE'], ['TJ  AUCH']],
  ] as const)('targets for a general appel of %j only the heads of %j', (targetJuridictionTypes, heads) => {
    const postes = targetedPostesOf({ ...NO_TARGET, targetJuridictionTypes, type: 'GENERAL' }, [
      AUCH,
      AGEN,
      MAMOUDZOU,
    ]);

    expect(postes.juridictions.map(({ id }) => id)).toEqual(heads);
  });

  it('targets the head of the juridictions picked for a specific appel, removed since or not, with their adaptation', () => {
    const appel = {
      ...NO_TARGET,
      targetJuridictions: [{ ...MAMOUDZOU, adaptsLignesDirectricesDeGestion: true }],
      type: 'SPECIFIC' as const,
    };

    expect(targetedPostesOf(appel, [AGEN, AUCH])).toEqual({
      juridictions: [
        {
          adaptsLignesDirectricesDeGestion: true,
          fonction: { id: 'PRESIDENT', label: 'Président' },
          id: 'TSA MAMOUDZOU',
          label: "Tribunal supérieur d'appel de Mamoudzou",
        },
      ],
      postes: [],
    });
  });

  it('targets the postes picked for an appel of the Cour de cassation from the highest with their adaptation and precision', () => {
    const appel = {
      ...NO_TARGET,
      targetPostes: [
        { ...CONSEILLER, adaptsLignesDirectricesDeGestion: true, precision: 'SRI', profiled: true },
        PRESIDENT_CHAMBRE_SOCIALE,
      ],
      type: 'CCASS' as const,
    };

    expect(targetedPostesOf(appel, [AGEN])).toEqual({
      juridictions: [],
      postes: [
        {
          adaptsLignesDirectricesDeGestion: false,
          chambre: { id: 'SOCIALE', label: 'Chambre sociale' },
          fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
          id: 'social-chambre-president',
          label: 'Président de la chambre sociale',
          precision: null,
        },
        {
          adaptsLignesDirectricesDeGestion: true,
          chambre: null,
          fonction: { id: 'CONSEILLER', label: 'Conseiller' },
          id: 'conseiller',
          label: 'Conseiller (profilé)',
          precision: 'SRI',
        },
      ],
    });
  });
});

describe('appliedPostesOf', () => {
  const TODAY = DateOnly.fromString('2026-12-18', 'yyyy-MM-dd');
  const SUBMITTED = {
    fonction: null,
    juridictionId: null,
    magistrat: { nominationDate: null },
    posteChambre: null,
    postePrecision: null,
    posteProfiled: null,
    status: 'SUBMITTED',
    submittedAt: new Date('2026-12-01T10:00:00Z'),
    targetPosteId: null,
  } as const;
  const onJuridiction = (juridictionId: string) => ({ ...SUBMITTED, juridictionId });

  it('counts the active candidatures of each juridiction, leaving out the withdrawn and the closed ones', () => {
    const closed = { ...onJuridiction(AUCH.codejur), magistrat: { nominationDate: new Date('2026-12-10') } };
    const withdrawn = { ...onJuridiction(AUCH.codejur), status: 'WITHDRAWN' as const };

    expect(
      appliedPostesOf(
        [onJuridiction(AUCH.codejur), closed, withdrawn, onJuridiction(AGEN.codejur)],
        [AGEN, AUCH],
        TODAY,
      ).juridictions,
    ).toEqual([
      { ...AGEN, activeCandidatureCount: 1 },
      { ...AUCH, activeCandidatureCount: 1 },
    ]);
  });

  it('keeps a poste of the Cour de cassation as its candidatures recorded it, without any active one when all were withdrawn', () => {
    const removed = {
      ...SUBMITTED,
      fonction: 'PRESIDENT_DE_CHAMBRE' as const,
      posteChambre: 'CRIMINELLE' as const,
      status: 'WITHDRAWN' as const,
      targetPosteId: 'removed',
    };

    expect(appliedPostesOf([removed, removed], [], TODAY)).toEqual({
      juridictions: [],
      postes: [
        {
          activeCandidatureCount: 0,
          chambre: 'CRIMINELLE',
          fonction: 'PRESIDENT_DE_CHAMBRE',
          id: 'removed',
          precision: null,
          profiled: false,
        },
      ],
    });
  });
});

describe('appelPosteGroupsOf', () => {
  const BASTIA = {
    codejur: 'CA  BASTIA',
    libelle: 'Cour d’appel de Bastia',
    typeJur: 'CA',
    ville_jur: 'BASTIA',
  };

  it('splits the heads of the juridictions of a general appel by fonction, then a juridiction closed since in its group', () => {
    const applied = {
      juridictions: [
        { ...AUCH, activeCandidatureCount: 2 },
        { ...BASTIA, activeCandidatureCount: 0 },
      ],
      postes: [],
    };

    expect(appelPosteGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN, MAMOUDZOU], applied)).toEqual([
      {
        id: 'PREMIER_PRESIDENT',
        label: "Premier président de cour d'appel",
        postes: [
          {
            activeCandidatureCount: 0,
            hasCandidatures: false,
            id: 'CA  AGEN',
            label: "Premier président - Cour d'appel d'Agen",
            shortLabel: "Cour d'appel d'Agen",
          },
          {
            activeCandidatureCount: 0,
            hasCandidatures: true,
            id: 'CA  BASTIA',
            label: 'Premier président - Cour d’appel de Bastia',
            shortLabel: 'Cour d’appel de Bastia',
          },
        ],
      },
      {
        id: 'PRESIDENT',
        label: 'Président de tribunal',
        postes: [
          {
            activeCandidatureCount: 2,
            hasCandidatures: true,
            id: 'TJ  AUCH',
            label: 'Président - Tribunal judiciaire d’Auch',
            shortLabel: 'Tribunal judiciaire d’Auch',
          },
          {
            activeCandidatureCount: 0,
            hasCandidatures: false,
            id: 'TSA MAMOUDZOU',
            label: "Président - Tribunal supérieur d'appel de Mamoudzou",
            shortLabel: "Tribunal supérieur d'appel de Mamoudzou",
          },
        ],
      },
    ]);
  });

  it('splits by fonction the heads of the juridictions of a specific appel and one removed since', () => {
    const appel = {
      ...NO_TARGET,
      targetJuridictions: [AUCH, AGEN].map((juridiction) => ({
        ...juridiction,
        adaptsLignesDirectricesDeGestion: false,
      })),
      type: 'SPECIFIC' as const,
    };
    const applied = { juridictions: [{ ...BASTIA, activeCandidatureCount: 1 }], postes: [] };

    expect(
      appelPosteGroupsOf(appel, [], applied).map(({ id, postes }) => ({
        id,
        postes: postes.map((poste) => poste.id),
      })),
    ).toEqual([
      { id: 'PREMIER_PRESIDENT', postes: ['CA  BASTIA', 'CA  AGEN'] },
      { id: 'PRESIDENT', postes: ['TJ  AUCH'] },
    ]);
  });

  it('leaves out a group without any poste', () => {
    const noCandidature = { juridictions: [], postes: [] };

    expect(
      appelPosteGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], noCandidature).map(({ id }) => id),
    ).toEqual(['PREMIER_PRESIDENT']);
  });

  it('lists first the postes with an active candidature, each part in its own order', () => {
    const applied = {
      juridictions: [
        { ...AGEN, activeCandidatureCount: 0 },
        { ...BASTIA, activeCandidatureCount: 1 },
      ],
      postes: [],
    };

    const [premiersPresidents] = appelPosteGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AGEN], applied);

    expect(premiersPresidents!.postes.map(({ id }) => id)).toEqual(['CA  BASTIA', 'CA  AGEN']);
  });

  it('keeps one group for an appel of the Cour de cassation with a poste removed since applied first under what it was', () => {
    const appel = { ...NO_TARGET, targetPostes: [CONSEILLER], type: 'CCASS' as const };
    const applied = {
      juridictions: [],
      postes: [
        {
          activeCandidatureCount: 3,
          chambre: 'CRIMINELLE',
          fonction: 'PRESIDENT_DE_CHAMBRE',
          id: 'removed',
          precision: null,
          profiled: false,
        },
      ] as const,
    };

    expect(appelPosteGroupsOf(appel, [AGEN], applied)).toEqual([
      {
        id: 'ALL',
        label: 'Poste',
        postes: [
          {
            activeCandidatureCount: 3,
            hasCandidatures: true,
            id: 'removed',
            label: 'Président de la chambre criminelle',
            shortLabel: 'Président de la chambre criminelle',
          },
          {
            activeCandidatureCount: 0,
            hasCandidatures: false,
            id: 'conseiller',
            label: 'Conseiller',
            shortLabel: 'Conseiller',
          },
        ],
      },
    ]);
  });

  it('names each profiled poste with its precision whether the appel still targets it or not', () => {
    const profiled = (id: string, precision: string) => ({ ...CONSEILLER, id, precision, profiled: true });
    const appel = {
      ...NO_TARGET,
      targetPostes: [
        profiled('documentation', 'affecté au service de documentation'),
        profiled('parquet', 'affecté au parquet général'),
      ],
      type: 'CCASS' as const,
    };
    const applied = {
      juridictions: [],
      postes: [{ ...profiled('removed', 'chargé de mission'), activeCandidatureCount: 1 }],
    };

    expect(appelPosteGroupsOf(appel, [], applied)[0]!.postes.map(({ label }) => label)).toEqual([
      'Conseiller (profilé) - chargé de mission',
      'Conseiller (profilé) - affecté au service de documentation',
      'Conseiller (profilé) - affecté au parquet général',
    ]);
  });
});

describe('appelSheetGroupsOf', () => {
  const targetJuridictions = [AUCH, AGEN].map((juridiction) => ({
    ...juridiction,
    adaptsLignesDirectricesDeGestion: false,
  }));
  const applied = { juridictions: [{ ...AUCH, activeCandidatureCount: 1 }], postes: [] };

  it('keeps the postes of a specific appel in one group with the active candidatures first', () => {
    const groups = appelSheetGroupsOf({ ...NO_TARGET, targetJuridictions, type: 'SPECIFIC' }, [], applied);

    expect(groups.map(({ id, postes }) => ({ id, postes: postes.map((poste) => poste.id) }))).toEqual([
      { id: 'ALL', postes: ['TJ  AUCH', 'CA  AGEN'] },
    ]);
  });

  it('keeps a juridiction removed from a specific appel after those it still targets', () => {
    const groups = appelSheetGroupsOf(
      {
        ...NO_TARGET,
        targetJuridictions: [{ ...AUCH, adaptsLignesDirectricesDeGestion: false }],
        type: 'SPECIFIC',
      },
      [],
      {
        juridictions: [AGEN, AUCH].map((juridiction) => ({ ...juridiction, activeCandidatureCount: 1 })),
        postes: [],
      },
    );

    expect(groups.map(({ postes }) => postes.map((poste) => poste.id))).toEqual([['TJ  AUCH', 'CA  AGEN']]);
  });

  it('splits a general appel as its page does', () => {
    const groups = appelSheetGroupsOf({ ...NO_TARGET, type: 'GENERAL' }, [AUCH, AGEN], applied);

    expect(groups.map(({ id }) => id)).toEqual(['PREMIER_PRESIDENT', 'PRESIDENT']);
  });
});
