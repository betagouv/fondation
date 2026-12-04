import {
  printedRecipientsOf,
  proposedRecipientsOf,
  RECIPIENT_OFFICES,
  recipientLinesOf,
  recipientOfficeOf,
  recipientsOf,
} from './call-for-applications-recipients';

describe('recipientLinesOf', () => {
  it('adapts the title of each office to its civility', () => {
    const lines = recipientLinesOf(
      RECIPIENT_OFFICES.map((office) => ({
        gender: office === 'INSPECTION_HEAD' ? 'FEMALE' : 'MALE',
        office,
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

  it('refuses a header missing one of its offices', () => {
    expect(() => recipientLinesOf([{ gender: 'MALE', office: 'PROSECUTOR_GENERAL' }])).toThrow(
      'INSPECTION_HEAD',
    );
  });
});

describe('recipientOfficeOf', () => {
  it('names the office whatever its holder with the line printed for each civility', () => {
    expect(recipientOfficeOf('PROSECUTOR_GENERAL')).toEqual({
      civilities: [
        { id: 'FEMALE', label: 'Madame', line: 'Madame la procureure générale près la Cour de cassation' },
        { id: 'MALE', label: 'Monsieur', line: 'Monsieur le procureur général près la Cour de cassation' },
      ],
      name: 'Parquet général de la Cour de cassation',
    });
  });
});

describe('recipientsOf', () => {
  it('keeps the civility proposed for an office left out', () => {
    expect(
      recipientsOf(
        [
          { gender: 'MALE', office: 'PROSECUTOR_GENERAL' },
          { gender: 'FEMALE', office: 'ENM_DIRECTOR' },
        ],
        [{ gender: 'FEMALE', office: 'PROSECUTOR_GENERAL' }],
      ),
    ).toEqual([
      { gender: 'FEMALE', office: 'PROSECUTOR_GENERAL' },
      { gender: 'FEMALE', office: 'ENM_DIRECTOR' },
    ]);
  });
});

describe('printedRecipientsOf', () => {
  const proposed = RECIPIENT_OFFICES.map((office) => ({ gender: 'FEMALE', office }) as const);

  it('keeps the civilities of the document', () => {
    const printed = [{ gender: 'MALE', office: 'ENM_DIRECTOR' }] as const;

    expect(printedRecipientsOf(printed, proposed)).toBe(printed);
  });

  it('prints the proposed ones for a document generated without any', () => {
    expect(printedRecipientsOf([], proposed)).toBe(proposed);
  });
});

describe('proposedRecipientsOf', () => {
  it('proposes the header of the template while no civility changed', () => {
    expect(proposedRecipientsOf([])).toEqual([
      { gender: 'MALE', office: 'PROSECUTOR_GENERAL' },
      { gender: 'MALE', office: 'INSPECTION_HEAD' },
      { gender: 'MALE', office: 'TSA_PRESIDENT' },
      { gender: 'MALE', office: 'JUDICIAL_SERVICES_DIRECTOR' },
      { gender: 'FEMALE', office: 'ENM_DIRECTOR' },
      { gender: 'FEMALE', office: 'ENG_DIRECTOR' },
    ]);
  });

  it('proposes the civility changed last over the one of the template', () => {
    expect(proposedRecipientsOf([{ gender: 'FEMALE', office: 'TSA_PRESIDENT' }])).toContainEqual({
      gender: 'FEMALE',
      office: 'TSA_PRESIDENT',
    });
  });
});
