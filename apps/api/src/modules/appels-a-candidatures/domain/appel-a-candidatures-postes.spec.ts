import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';

import {
  courDeCassationPostesOf,
  headOfJuridictionTitlesOf,
  postesInSentence,
  targetPostesOf,
} from './appel-a-candidatures-postes';
import type { TargetPoste } from './target-poste';

const juridiction = (typeJur: string, libelle: string | null, ville_jur: string | null = null) => ({
  codejur: `${typeJur}  ${ville_jur ?? 'X'}`,
  libelle,
  typeJur,
  ville_jur,
});

describe('targetPostesOf', () => {
  it.each([
    [juridiction('TJ', 'Tribunal judiciaire de Tarbes'), 'président du tribunal judiciaire de Tarbes'],
    [juridiction('CA', "Cour d'appel d'Agen"), "premier président de la cour d'appel d'Agen"],
    [
      juridiction('TSA', "Tribunal supérieur d'appel de Mamoudzou"),
      "président du tribunal supérieur d'appel de Mamoudzou",
    ],
    [
      juridiction('TPI', 'Tribunal de première instance de Nouméa'),
      'président du tribunal de première instance de Nouméa',
    ],
  ])('names the head of a single juridiction: %j', (target, expected) => {
    expect(targetPostesOf([target])).toEqual([expected]);
  });

  it('gathers the juridictions of one kind in a single poste with "de" before each place', () => {
    expect(
      targetPostesOf([
        juridiction('CA', "Cour d'appel de Grenoble"),
        juridiction('TJ', 'Tribunal judiciaire de Carpentras'),
        juridiction('TJ', 'Tribunal judiciaire du Mans'),
        juridiction('TJ', "Tribunal judiciaire d'Albi"),
      ]),
    ).toEqual([
      "premier président de la cour d'appel de Grenoble",
      "président des tribunaux judiciaires de Carpentras, du Mans et d'Albi",
    ]);
  });

  it('puts the postes in the order of the kinds whatever the order of the juridictions', () => {
    expect(
      targetPostesOf([
        juridiction('TSA', "Tribunal supérieur d'appel de Mamoudzou"),
        juridiction('CA', "Cour d'appel de Nîmes"),
      ]),
    ).toEqual([
      "premier président de la cour d'appel de Nîmes",
      "président du tribunal supérieur d'appel de Mamoudzou",
    ]);
  });

  it('reads the head from the type of the juridiction and not from its label', () => {
    expect(targetPostesOf([juridiction('CA', 'Cour d’appel de Lyon')])).toEqual([
      "premier président de la cour d'appel de Lyon",
    ]);
    expect(targetPostesOf([juridiction('CA', null, 'Agen')])).toEqual([
      "premier président de la cour d'appel d'Agen",
    ]);
  });
});

describe('headOfJuridictionTitlesOf', () => {
  it('names each head once in the order of the kinds', () => {
    expect(headOfJuridictionTitlesOf([{ typeJur: 'TJ' }, { typeJur: 'CA' }, { typeJur: 'TJ' }])).toEqual([
      "Premier président de cour d'appel",
      'Président de tribunal judiciaire',
    ]);
  });
});

describe('postesInSentence', () => {
  it('puts "de" before each poste and elides it before a vowel', () => {
    expect(postesInSentence(['conseiller', 'auditeur (G1)'])).toBe("de conseiller et d'auditeur (G1)");
  });
});

describe('courDeCassationPostesOf', () => {
  const poste = (
    fonction: CourDeCassationFonction,
    props: Partial<Pick<TargetPoste, 'chambre' | 'precision' | 'profiled'>> = {},
  ) => ({ chambre: null, fonction, precision: null, profiled: false, ...props });

  it('names the postes in their order with the chambre of a président de chambre', () => {
    expect(
      courDeCassationPostesOf([
        poste('PREMIER_PRESIDENT'),
        poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
        poste('CONSEILLER'),
      ]),
    ).toEqual(['premier président', 'président de la chambre sociale', 'conseiller']);
  });

  it.each([
    [['AUDITEUR_PREMIER_GRADE'], ['auditeur (G1)']],
    [['AUDITEUR_SECOND_GRADE'], ['auditeur (G2)']],
    [['AUDITEUR_SECOND_GRADE', 'AUDITEUR_PREMIER_GRADE'], ['auditeur (G1 et G2)']],
  ] as const)('gives the grades of the auditeurs %j', (fonctions, postes) => {
    expect(courDeCassationPostesOf(fonctions.map((fonction) => poste(fonction)))).toEqual(postes);
  });

  it('adds the precision of each profiled poste beside the poste not profiled of its fonction', () => {
    expect(
      courDeCassationPostesOf([
        poste('CONSEILLER'),
        poste('CONSEILLER', { precision: 'affecté au SRI', profiled: true }),
        poste('CONSEILLER', { precision: 'affecté au SDER', profiled: true }),
      ]),
    ).toEqual(['conseiller', 'conseiller - affecté au SRI', 'conseiller - affecté au SDER']);
  });

  it('keeps both grades of auditeur together while they share their precision', () => {
    expect(
      courDeCassationPostesOf([
        poste('AUDITEUR_SECOND_GRADE', { precision: 'chargé de mission', profiled: true }),
        poste('AUDITEUR_PREMIER_GRADE', { precision: 'chargé de mission', profiled: true }),
      ]),
    ).toEqual(['auditeur (G1 et G2) - chargé de mission']);
  });

  it('splits the grades of auditeur once their precisions differ', () => {
    expect(
      courDeCassationPostesOf([
        poste('AUDITEUR_SECOND_GRADE'),
        poste('AUDITEUR_PREMIER_GRADE', { precision: 'chargé de mission', profiled: true }),
      ]),
    ).toEqual(['auditeur (G2)', 'auditeur (G1) - chargé de mission']);
  });

  it('keeps apart an auditeur profiled without precision from one not profiled', () => {
    expect(
      courDeCassationPostesOf([
        poste('AUDITEUR_PREMIER_GRADE'),
        poste('AUDITEUR_PREMIER_GRADE', { profiled: true }),
      ]),
    ).toEqual(['auditeur (G1)', 'auditeur (G1)']);
  });

  it('names a profiled poste without precision by its title alone', () => {
    expect(courDeCassationPostesOf([poste('CONSEILLER', { profiled: true })])).toEqual(['conseiller']);
  });
});
