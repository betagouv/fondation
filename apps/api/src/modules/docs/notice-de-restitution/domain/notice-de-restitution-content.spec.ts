import { NoticeDeRestitutionContent, NoticeDeRestitutionFile } from './notice-de-restitution-content';

describe('NoticeDeRestitutionContent', () => {
  it('should read the same as itself', () => {
    const content = NoticeDeRestitutionContent.from([
      aFile(),
      aFile({ nominationFileId: 'nf-2', number: 2 }),
    ]);

    expect(content.differsFrom(content)).toBe(false);
  });

  it('should ignore the order the propositions come in', () => {
    const second = aFile({ nominationFileId: 'nf-2', number: 2 });

    expect(
      NoticeDeRestitutionContent.from([aFile(), second]).differsFrom(
        NoticeDeRestitutionContent.from([second, aFile()]),
      ),
    ).toBe(false);
  });

  it('should differ when a proposition is added', () => {
    expect(
      NoticeDeRestitutionContent.from([aFile()]).differsFrom(
        NoticeDeRestitutionContent.from([aFile(), aFile({ nominationFileId: 'nf-2', number: 2 })]),
      ),
    ).toBe(true);
  });

  it('should differ when a proposition is removed', () => {
    expect(
      NoticeDeRestitutionContent.from([aFile(), aFile({ nominationFileId: 'nf-2', number: 2 })]).differsFrom(
        NoticeDeRestitutionContent.from([aFile()]),
      ),
    ).toBe(true);
  });

  it('should differ when a proposition is replaced by another', () => {
    expect(
      NoticeDeRestitutionContent.from([aFile()]).differsFrom(
        NoticeDeRestitutionContent.from([aFile({ nominationFileId: 'nf-2' })]),
      ),
    ).toBe(true);
  });

  it.each<[string, Partial<NoticeDeRestitutionFile>]>([
    ['the magistrat name', { name: 'Jean-Michel JARRE' }],
    ['the rank the propositions are read in', { number: 12 }],
    ['the outcome', { outcome: 'NON_VALIDATED' }],
    ['the reason given for the outcome', { outcomeComment: `l'intéressée a renoncé` }],
    ['the targeted grade', { targetedGrade: 'I' }],
    ['the targeted position', { targetedPosition: `Premier président de la cour d'appel de Paris` }],
  ])('should differ when %s changes', (_, change) => {
    expect(
      NoticeDeRestitutionContent.from([aFile()]).differsFrom(
        NoticeDeRestitutionContent.from([aFile(change)]),
      ),
    ).toBe(true);
  });
});

function aFile(overrides: Partial<NoticeDeRestitutionFile> = {}): NoticeDeRestitutionFile {
  return {
    name: 'Jeanne MAS',
    nominationFileId: 'nf-1',
    number: 1,
    outcome: 'VALIDATED',
    outcomeComment: null,
    targetedGrade: 'HH',
    targetedPosition: 'Président du tribunal judiciaire de Marseille',
    ...overrides,
  };
}
