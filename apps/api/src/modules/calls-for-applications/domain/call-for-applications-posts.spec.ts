import { headOfCourtTitlesOf, postsInSentence, targetPostsOf } from './call-for-applications-posts';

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
  it('repeats "de" before each post after the first', () => {
    expect(
      postsInSentence([
        "premier président de la cour d'appel de Grenoble",
        'président du tribunal judiciaire',
      ]),
    ).toBe("premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire");
  });
});
