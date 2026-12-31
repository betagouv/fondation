import { NoticeDeRestitutionContent, NoticeDeRestitutionProposition } from './notice-de-restitution-content';

describe('NoticeDeRestitutionContent', () => {
  it('should read the same as itself', () => {
    const content = NoticeDeRestitutionContent.from([
      aProposition(),
      aProposition({ number: 2, propositionId: 'proposition-2' }),
    ]);

    expect(content.differsFrom(content)).toBe(false);
  });

  it('should ignore the order the propositions come in', () => {
    const second = aProposition({ number: 2, propositionId: 'proposition-2' });

    expect(
      NoticeDeRestitutionContent.from([aProposition(), second]).differsFrom(
        NoticeDeRestitutionContent.from([second, aProposition()]),
      ),
    ).toBe(false);
  });

  it('should differ when a proposition is added', () => {
    expect(
      NoticeDeRestitutionContent.from([aProposition()]).differsFrom(
        NoticeDeRestitutionContent.from([
          aProposition(),
          aProposition({ number: 2, propositionId: 'proposition-2' }),
        ]),
      ),
    ).toBe(true);
  });

  it('should differ when a proposition is removed', () => {
    expect(
      NoticeDeRestitutionContent.from([
        aProposition(),
        aProposition({ number: 2, propositionId: 'proposition-2' }),
      ]).differsFrom(NoticeDeRestitutionContent.from([aProposition()])),
    ).toBe(true);
  });

  it('should differ when a proposition is replaced by another', () => {
    expect(
      NoticeDeRestitutionContent.from([aProposition()]).differsFrom(
        NoticeDeRestitutionContent.from([aProposition({ propositionId: 'proposition-2' })]),
      ),
    ).toBe(true);
  });

  it.each<[string, Partial<NoticeDeRestitutionProposition>]>([
    ['the magistrat name', { name: 'Jean-Michel JARRE' }],
    ['the rank the propositions are read in', { number: 12 }],
    ['the issue', { issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' }],
    ['the reason given for the issue', { issueComment: `l'intéressée a renoncé` }],
    ['the targeted grade', { targetedGrade: 'I' }],
    ['the targeted poste', { targetedPoste: `Premier président de la cour d'appel de Paris` }],
  ])('should differ when %s changes', (_, change) => {
    expect(
      NoticeDeRestitutionContent.from([aProposition()]).differsFrom(
        NoticeDeRestitutionContent.from([aProposition(change)]),
      ),
    ).toBe(true);
  });
});

function aProposition(
  overrides: Partial<NoticeDeRestitutionProposition> = {},
): NoticeDeRestitutionProposition {
  return {
    issue: 'AVIS_CONFORME_OU_FAVORABLE',
    issueComment: null,
    name: 'Jeanne MAS',
    number: 1,
    propositionId: 'proposition-1',
    targetedGrade: 'HH',
    targetedPoste: 'Président du tribunal judiciaire de Marseille',
    ...overrides,
  };
}
