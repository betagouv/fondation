type Civility = 'MADAME' | 'MONSIEUR';

type Recipient = { civility: Civility; forms: Record<Civility, string> };

/** the civility each office holds today until an administrator sets it */
const RECIPIENTS: readonly (Recipient | string)[] = [
  {
    civility: 'MONSIEUR',
    forms: {
      MADAME: 'Madame la procureure générale près la Cour de cassation',
      MONSIEUR: 'Monsieur le procureur général près la Cour de cassation',
    },
  },
  {
    civility: 'MONSIEUR',
    forms: {
      MADAME: "Madame la cheffe de l'inspection générale de la justice",
      MONSIEUR: "Monsieur le chef de l'inspection générale de la justice",
    },
  },
  "Mesdames et Messieurs les premiers présidents des cours d'appel",
  'Mesdames et Messieurs les procureurs généraux près lesdites cours (Métropole et outre-mer)',
  {
    civility: 'MONSIEUR',
    forms: {
      MADAME: "Madame la présidente du tribunal supérieur d'appel",
      MONSIEUR: "Monsieur le président du tribunal supérieur d'appel",
    },
  },
  {
    civility: 'MONSIEUR',
    forms: {
      MADAME: 'Madame la directrice des services judiciaires',
      MONSIEUR: 'Monsieur le directeur des services judiciaires',
    },
  },
  {
    civility: 'MADAME',
    forms: {
      MADAME: "Madame la directrice de l'École nationale de la magistrature",
      MONSIEUR: "Monsieur le directeur de l'École nationale de la magistrature",
    },
  },
  {
    civility: 'MADAME',
    forms: {
      MADAME: "Madame la directrice de l'École nationale des greffes",
      MONSIEUR: "Monsieur le directeur de l'École nationale des greffes",
    },
  },
];

/** the offices a call for applications is sent to in the order of its header */
export function callForApplicationsRecipients(): string[] {
  return RECIPIENTS.map((recipient) =>
    typeof recipient === 'string' ? recipient : recipient.forms[recipient.civility],
  );
}
