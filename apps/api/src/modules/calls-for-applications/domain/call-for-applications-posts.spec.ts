import { courtOfCassationPostsOf, postsInSentence, targetPostsOf } from './call-for-applications-posts';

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
  it('puts "de" before each post and elides it before a vowel', () => {
    expect(postsInSentence(['conseiller', 'auditeur (G1)'])).toBe("de conseiller et d'auditeur (G1)");
  });
});

describe('courtOfCassationPostsOf', () => {
  it('names the positions in the order of the hierarchy', () => {
    expect(courtOfCassationPostsOf(['FIRST_PRESIDENT', 'COUNSELLOR'], [])).toEqual([
      'premier président',
      'conseiller',
    ]);
  });

  it.each([
    [['AUDITOR_FIRST_GRADE'], ['auditeur (G1)']],
    [['AUDITOR_SECOND_GRADE'], ['auditeur (G2)']],
    [['AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'], ['auditeur (G1 et G2)']],
  ] as const)('gives the grades of the auditors %j', (positions, posts) => {
    expect(courtOfCassationPostsOf(positions, [])).toEqual(posts);
  });

  it('adds the precision of a profiled post', () => {
    expect(
      courtOfCassationPostsOf(
        ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'],
        [{ position: 'REFERENDARY_COUNSELLOR', precision: 'affecté au secrétariat général' }],
      ),
    ).toEqual(['conseiller', 'conseiller référendaire - affecté au secrétariat général']);
  });

  it('keeps both grades of auditor together while they share their precision', () => {
    expect(
      courtOfCassationPostsOf(
        ['AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'],
        [
          { position: 'AUDITOR_FIRST_GRADE', precision: 'chargé de mission' },
          { position: 'AUDITOR_SECOND_GRADE', precision: 'chargé de mission' },
        ],
      ),
    ).toEqual(['auditeur (G1 et G2) - chargé de mission']);
  });

  it('splits the grades of auditor once their precisions differ', () => {
    expect(
      courtOfCassationPostsOf(
        ['AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'],
        [{ position: 'AUDITOR_FIRST_GRADE', precision: 'chargé de mission' }],
      ),
    ).toEqual(['auditeur (G1) - chargé de mission', 'auditeur (G2)']);
  });

  it('names a profiled post without precision by its title alone', () => {
    expect(courtOfCassationPostsOf(['COUNSELLOR'], [{ position: 'COUNSELLOR', precision: null }])).toEqual([
      'conseiller',
    ]);
  });
});
