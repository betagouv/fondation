import type { FoundCallForApplicationsDocumentDto } from '@api/types';

export const RECIPIENTS: FoundCallForApplicationsDocumentDto['recipients'] = [
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: 'Madame la procureure générale près la Cour de cassation' },
      { id: 'MALE', label: 'Monsieur', line: 'Monsieur le procureur général près la Cour de cassation' },
    ],
    id: 'PROSECUTOR_GENERAL',
    name: 'Parquet général de la Cour de cassation',
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la cheffe de l'inspection générale de la justice" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le chef de l'inspection générale de la justice" },
    ],
    id: 'INSPECTION_HEAD',
    name: 'Inspection générale de la justice',
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la présidente du tribunal supérieur d'appel" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le président du tribunal supérieur d'appel" },
    ],
    id: 'TSA_PRESIDENT',
    name: "Tribunal supérieur d'appel",
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: 'Madame la directrice des services judiciaires' },
      { id: 'MALE', label: 'Monsieur', line: 'Monsieur le directeur des services judiciaires' },
    ],
    id: 'JUDICIAL_SERVICES_DIRECTOR',
    name: 'Direction des services judiciaires',
  },
  {
    civility: 'FEMALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la directrice de l'École nationale de la magistrature" },
      {
        id: 'MALE',
        label: 'Monsieur',
        line: "Monsieur le directeur de l'École nationale de la magistrature",
      },
    ],
    id: 'ENM_DIRECTOR',
    name: 'École nationale de la magistrature',
  },
  {
    civility: 'FEMALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la directrice de l'École nationale des greffes" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le directeur de l'École nationale des greffes" },
    ],
    id: 'ENG_DIRECTOR',
    name: 'École nationale des greffes',
  },
];
