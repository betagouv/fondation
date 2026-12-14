import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';

import {
  courtOfCassationPostsOf,
  headOfCourtTitlesOf,
  postsInSentence,
  targetPostsOf,
} from './call-for-applications-posts';
import type { TargetPosition } from './target-position';

const court = (typeJur: string, libelle: string | null, ville_jur: string | null = null) => ({
  codejur: `${typeJur}  ${ville_jur ?? 'X'}`,
  libelle,
  typeJur,
  ville_jur,
});

describe('targetPostsOf', () => {
  it.each([
    [court('TJ', 'Tribunal judiciaire de Tarbes'), 'président du tribunal judiciaire de Tarbes'],
    [court('CA', "Cour d'appel d'Agen"), "premier président de la cour d'appel d'Agen"],
    [
      court('TSA', "Tribunal supérieur d'appel de Mamoudzou"),
      "président du tribunal supérieur d'appel de Mamoudzou",
    ],
    [
      court('TPI', 'Tribunal de première instance de Nouméa'),
      'président du tribunal de première instance de Nouméa',
    ],
  ])('names the head of a single court: %j', (target, expected) => {
    expect(targetPostsOf([target])).toEqual([expected]);
  });

  it('gathers the courts of one kind in a single post with "de" before each place', () => {
    expect(
      targetPostsOf([
        court('CA', "Cour d'appel de Grenoble"),
        court('TJ', 'Tribunal judiciaire de Carpentras'),
        court('TJ', 'Tribunal judiciaire du Mans'),
        court('TJ', "Tribunal judiciaire d'Albi"),
      ]),
    ).toEqual([
      "premier président de la cour d'appel de Grenoble",
      "président des tribunaux judiciaires de Carpentras, du Mans et d'Albi",
    ]);
  });

  it('puts the posts in the order of the kinds whatever the order of the courts', () => {
    expect(
      targetPostsOf([
        court('TSA', "Tribunal supérieur d'appel de Mamoudzou"),
        court('CA', "Cour d'appel de Nîmes"),
      ]),
    ).toEqual([
      "premier président de la cour d'appel de Nîmes",
      "président du tribunal supérieur d'appel de Mamoudzou",
    ]);
  });

  it('reads the head from the type of the court and not from its label', () => {
    expect(targetPostsOf([court('CA', 'Cour d’appel de Lyon')])).toEqual([
      "premier président de la cour d'appel de Lyon",
    ]);
    expect(targetPostsOf([court('CA', null, 'Agen')])).toEqual([
      "premier président de la cour d'appel d'Agen",
    ]);
  });
});

describe('headOfCourtTitlesOf', () => {
  it('names each head once in the order of the kinds', () => {
    expect(headOfCourtTitlesOf([{ typeJur: 'TJ' }, { typeJur: 'CA' }, { typeJur: 'TJ' }])).toEqual([
      "Premier président de cour d'appel",
      'Président de tribunal judiciaire',
    ]);
  });
});

describe('postsInSentence', () => {
  it('puts "de" before each post and elides it before a vowel', () => {
    expect(postsInSentence(['conseiller', 'auditeur (G1)'])).toBe("de conseiller et d'auditeur (G1)");
  });
});

describe('courtOfCassationPostsOf', () => {
  const post = (
    position: CourtOfCassationPosition,
    props: Partial<Pick<TargetPosition, 'chamber' | 'precision' | 'profiled'>> = {},
  ) => ({ chamber: null, position, precision: null, profiled: false, ...props });

  it('names the posts in their order with the chamber of a chamber president', () => {
    expect(
      courtOfCassationPostsOf([
        post('FIRST_PRESIDENT'),
        post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
        post('COUNSELLOR'),
      ]),
    ).toEqual(['premier président', 'président de la chambre sociale', 'conseiller']);
  });

  it.each([
    [['AUDITOR_FIRST_GRADE'], ['auditeur (G1)']],
    [['AUDITOR_SECOND_GRADE'], ['auditeur (G2)']],
    [['AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'], ['auditeur (G1 et G2)']],
  ] as const)('gives the grades of the auditors %j', (positions, posts) => {
    expect(courtOfCassationPostsOf(positions.map((position) => post(position)))).toEqual(posts);
  });

  it('adds the precision of each profiled post beside the post not profiled of its position', () => {
    expect(
      courtOfCassationPostsOf([
        post('COUNSELLOR'),
        post('COUNSELLOR', { precision: 'affecté au SRI', profiled: true }),
        post('COUNSELLOR', { precision: 'affecté au SDER', profiled: true }),
      ]),
    ).toEqual(['conseiller', 'conseiller - affecté au SRI', 'conseiller - affecté au SDER']);
  });

  it('keeps both grades of auditor together while they share their precision', () => {
    expect(
      courtOfCassationPostsOf([
        post('AUDITOR_SECOND_GRADE', { precision: 'chargé de mission', profiled: true }),
        post('AUDITOR_FIRST_GRADE', { precision: 'chargé de mission', profiled: true }),
      ]),
    ).toEqual(['auditeur (G1 et G2) - chargé de mission']);
  });

  it('splits the grades of auditor once their precisions differ', () => {
    expect(
      courtOfCassationPostsOf([
        post('AUDITOR_SECOND_GRADE'),
        post('AUDITOR_FIRST_GRADE', { precision: 'chargé de mission', profiled: true }),
      ]),
    ).toEqual(['auditeur (G2)', 'auditeur (G1) - chargé de mission']);
  });

  it('keeps apart an auditor profiled without precision from one not profiled', () => {
    expect(
      courtOfCassationPostsOf([post('AUDITOR_FIRST_GRADE'), post('AUDITOR_FIRST_GRADE', { profiled: true })]),
    ).toEqual(['auditeur (G1)', 'auditeur (G1)']);
  });

  it('names a profiled post without precision by its title alone', () => {
    expect(courtOfCassationPostsOf([post('COUNSELLOR', { profiled: true })])).toEqual(['conseiller']);
  });
});
