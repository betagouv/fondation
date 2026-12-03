import { postsInSentence, targetPostsOf } from './call-for-applications-posts';

const courts = (...labels: string[]) => labels.map((label) => ({ label }));

describe('targetPostsOf', () => {
  it.each([
    ['Tribunal judiciaire de Tarbes', 'président du tribunal judiciaire de Tarbes'],
    ["Cour d'appel d'Agen", "premier président de la cour d'appel d'Agen"],
    ["Tribunal supérieur d'appel de Mamoudzou", "président du tribunal supérieur d'appel de Mamoudzou"],
    ['Tribunal de première instance de Nouméa', 'président du tribunal de première instance de Nouméa'],
  ])('names the head of a single court: %s', (label, expected) => {
    expect(targetPostsOf(courts(label))).toEqual([expected]);
  });

  it('gathers the courts of one kind in a single post in their order', () => {
    expect(
      targetPostsOf(
        courts(
          "Cour d'appel de Grenoble",
          'Tribunal judiciaire de Carpentras',
          'Tribunal judiciaire de Châteauroux',
          'Tribunal judiciaire de Limoges',
        ),
      ),
    ).toEqual([
      "premier président de la cour d'appel de Grenoble",
      'président des tribunaux judiciaires de Carpentras, Châteauroux et Limoges',
    ]);
  });

  it('keeps the article of each place once one of them needs its own', () => {
    expect(
      targetPostsOf(
        courts(
          'Tribunal judiciaire de Carpentras',
          'Tribunal judiciaire du Mans',
          "Tribunal judiciaire d'Albi",
        ),
      ),
    ).toEqual(["président des tribunaux judiciaires de Carpentras, du Mans et d'Albi"]);
  });

  it('keeps "de la" before a place since its article cannot go', () => {
    expect(
      targetPostsOf(courts('Tribunal judiciaire de Carpentras', 'Tribunal judiciaire de la Rochelle')),
    ).toEqual(['président des tribunaux judiciaires de Carpentras et de la Rochelle']);
  });

  it('keeps a court whose label is unknown as its own post', () => {
    expect(targetPostsOf(courts('T1234'))).toEqual(['président de la juridiction T1234']);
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
