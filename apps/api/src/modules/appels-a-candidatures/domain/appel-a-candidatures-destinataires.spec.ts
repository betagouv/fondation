import {
  destinataireLinesOf,
  destinatairesOf,
  fonctionDuDestinataireOf,
  FONCTIONS_DES_DESTINATAIRES,
  printedDestinatairesOf,
  proposedDestinatairesOf,
} from './appel-a-candidatures-destinataires';

describe('destinataireLinesOf', () => {
  it('adapts the title of each fonction to its civility', () => {
    const lines = destinataireLinesOf(
      FONCTIONS_DES_DESTINATAIRES.map((fonction) => ({
        fonction,
        gender: fonction === 'CHEF_INSPECTION_GENERALE' ? 'FEMALE' : 'MALE',
      })),
    );

    expect(lines).toEqual([
      'Monsieur le procureur général près la Cour de cassation',
      "Madame la cheffe de l'inspection générale de la justice",
      "Mesdames et Messieurs les premiers présidents des cours d'appel",
      'Mesdames et Messieurs les procureurs généraux près lesdites cours (Métropole et outre-mer)',
      "Monsieur le président du tribunal supérieur d'appel",
      'Monsieur le directeur des services judiciaires',
      "Monsieur le directeur de l'École nationale de la magistrature",
      "Monsieur le directeur de l'École nationale des greffes",
    ]);
  });

  it('refuses a header missing one of its fonctions', () => {
    expect(() => destinataireLinesOf([{ fonction: 'PROCUREUR_GENERAL', gender: 'MALE' }])).toThrow(
      'CHEF_INSPECTION_GENERALE',
    );
  });
});

describe('fonctionDuDestinataireOf', () => {
  it('names the fonction with the line printed for each civility', () => {
    expect(fonctionDuDestinataireOf('PROCUREUR_GENERAL')).toEqual({
      civilities: [
        { id: 'FEMALE', label: 'Madame', line: 'Madame la procureure générale près la Cour de cassation' },
        { id: 'MALE', label: 'Monsieur', line: 'Monsieur le procureur général près la Cour de cassation' },
      ],
      name: 'Parquet général de la Cour de cassation',
    });
  });
});

describe('destinatairesOf', () => {
  it('keeps the civility proposed for a fonction left out', () => {
    expect(
      destinatairesOf(
        [
          { fonction: 'PROCUREUR_GENERAL', gender: 'MALE' },
          { fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' },
        ],
        [{ fonction: 'PROCUREUR_GENERAL', gender: 'FEMALE' }],
      ),
    ).toEqual([
      { fonction: 'PROCUREUR_GENERAL', gender: 'FEMALE' },
      { fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' },
    ]);
  });
});

describe('printedDestinatairesOf', () => {
  const proposed = FONCTIONS_DES_DESTINATAIRES.map((fonction) => ({ fonction, gender: 'FEMALE' }) as const);

  it('keeps the civilities of the document', () => {
    const printed = [{ fonction: 'DIRECTEUR_ENM', gender: 'MALE' }] as const;

    expect(printedDestinatairesOf(printed, proposed)).toBe(printed);
  });

  it('prints the proposed ones for a document generated without any', () => {
    expect(printedDestinatairesOf([], proposed)).toBe(proposed);
  });
});

describe('proposedDestinatairesOf', () => {
  it('proposes the header of the template while no civility changed', () => {
    expect(proposedDestinatairesOf([])).toEqual([
      { fonction: 'PROCUREUR_GENERAL', gender: 'MALE' },
      { fonction: 'CHEF_INSPECTION_GENERALE', gender: 'MALE' },
      { fonction: 'PRESIDENT_TSA', gender: 'MALE' },
      { fonction: 'DIRECTEUR_SERVICES_JUDICIAIRES', gender: 'MALE' },
      { fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' },
      { fonction: 'DIRECTEUR_ENG', gender: 'FEMALE' },
    ]);
  });

  it('proposes the civility changed last over the one of the template', () => {
    expect(proposedDestinatairesOf([{ fonction: 'PRESIDENT_TSA', gender: 'FEMALE' }])).toContainEqual({
      fonction: 'PRESIDENT_TSA',
      gender: 'FEMALE',
    });
  });
});
