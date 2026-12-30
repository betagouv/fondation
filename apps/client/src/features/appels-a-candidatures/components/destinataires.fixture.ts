import type { FoundAppelACandidaturesDocumentDto } from '@api/types';

export const DESTINATAIRES: FoundAppelACandidaturesDocumentDto['destinataires'] = [
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: 'Madame la procureure générale près la Cour de cassation' },
      { id: 'MALE', label: 'Monsieur', line: 'Monsieur le procureur général près la Cour de cassation' },
    ],
    id: 'PROCUREUR_GENERAL',
    name: 'Parquet général de la Cour de cassation',
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la cheffe de l'inspection générale de la justice" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le chef de l'inspection générale de la justice" },
    ],
    id: 'CHEF_INSPECTION_GENERALE',
    name: 'Inspection générale de la justice',
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la présidente du tribunal supérieur d'appel" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le président du tribunal supérieur d'appel" },
    ],
    id: 'PRESIDENT_TSA',
    name: "Tribunal supérieur d'appel",
  },
  {
    civility: 'MALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: 'Madame la directrice des services judiciaires' },
      { id: 'MALE', label: 'Monsieur', line: 'Monsieur le directeur des services judiciaires' },
    ],
    id: 'DIRECTEUR_SERVICES_JUDICIAIRES',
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
    id: 'DIRECTEUR_ENM',
    name: 'École nationale de la magistrature',
  },
  {
    civility: 'FEMALE',
    civilities: [
      { id: 'FEMALE', label: 'Madame', line: "Madame la directrice de l'École nationale des greffes" },
      { id: 'MALE', label: 'Monsieur', line: "Monsieur le directeur de l'École nationale des greffes" },
    ],
    id: 'DIRECTEUR_ENG',
    name: 'École nationale des greffes',
  },
];
