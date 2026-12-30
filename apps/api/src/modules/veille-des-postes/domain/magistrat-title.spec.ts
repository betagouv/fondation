import {
  civilityOf,
  courDAppelHeadTitle,
  magistratCourDeCassationTitle,
  tribunalJudiciairePresidentTitle,
} from './magistrat-title';

describe('civilityOf', () => {
  it.each([
    ['MME', 'MME'],
    ['M.', 'M.'],
    ['Mme', null],
    [null, null],
  ])('reads the LOLFI civility %s as %s', (lolfi, civility) => {
    expect(civilityOf(lolfi)).toBe(civility);
  });
});

describe('courDAppelHeadTitle', () => {
  it.each([
    ['M.', "Premier président de la cour d'appel d'Agen"],
    ['MME', "Première présidente de la cour d'appel d'Agen"],
  ] as const)('titles a magistrat %s', (civility, title) => {
    expect(
      courDAppelHeadTitle({ civility, juridictionLabel: "Cour d'appel d'Agen", juridictionTypeId: 'CA' }),
    ).toBe(title);
  });

  it("titles the head of a tribunal supérieur d'appel as its president", () => {
    expect(
      courDAppelHeadTitle({
        civility: 'M.',
        juridictionLabel: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
        juridictionTypeId: 'TSA',
      }),
    ).toBe("Président du tribunal supérieur d'appel de Saint-Pierre et Miquelon");
  });
});

describe('magistratCourDeCassationTitle', () => {
  it('titles a chamber president', () => {
    expect(
      magistratCourDeCassationTitle({ civility: 'M.', fonction: 'CHAMBER_PRESIDENT', service: 'ORDINARY' }),
    ).toBe('Président de chambre à la Cour de cassation');
  });

  it('titles a counsellor in extraordinary service', () => {
    expect(
      magistratCourDeCassationTitle({ civility: 'MME', fonction: 'COUNSELLOR', service: 'EXTRAORDINARY' }),
    ).toBe('Conseillère en service extraordinaire à la Cour de cassation');
  });

  it('titles the first president of the juridiction, not in it', () => {
    expect(
      magistratCourDeCassationTitle({ civility: 'MME', fonction: 'FIRST_PRESIDENT', service: 'ORDINARY' }),
    ).toBe('Première présidente de la Cour de cassation');
  });
});

describe('tribunalJudiciairePresidentTitle', () => {
  it('titles a president', () => {
    expect(
      tribunalJudiciairePresidentTitle({
        civility: 'MME',
        juridictionLabel: 'Tribunal judiciaire de Grasse',
      }),
    ).toBe('Présidente du tribunal judiciaire de Grasse');
  });
});
