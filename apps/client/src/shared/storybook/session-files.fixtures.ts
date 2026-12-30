import { makeSessionNominationFile } from '@/test-utils/factories/session-nomination-file.factory';
import type { ListedMembreSessionRapportsDto, PaginatedMembreListItemDto } from '@api/types';

/** `user-1` is the membre logged in by `authHandlers` so the membre view shows their own rapports */
const sessionRapporteurs = {
  bernard: { id: 'user-2', firstName: 'Rachel', lastName: 'Bernard' },
  lemoine: { id: 'user-1', firstName: 'Nadia', lastName: 'Lemoine' },
  roche: { id: 'user-3', firstName: 'Antoine', lastName: 'Roche' },
};

export const sessionFiles = [
  makeSessionNominationFile({
    content: {
      grade: 'I',
      gradeCible: 'HH',
      nomMagistrat: 'KOFFI Aminata',
      numeroDeDossier: 1,
      outcome: { comment: null, value: 'WAITING_DSJ' },
      posteActuel: 'Présidente du tribunal judiciaire de VALENCIENNES',
      posteCible: 'Première présidente CA DOUAI',
      status: { value: 'DSJ_PLANNED', dates: [{ year: 2026, month: 6, day: 1 }] },
    },
    hasAttachment: true,
    id: 'dossier-1',
    rapporteurs: [sessionRapporteurs.bernard, sessionRapporteurs.lemoine],
  }),

  makeSessionNominationFile({
    content: {
      grade: 'I',
      gradeCible: 'HH',
      lockedReason: 'RESTITUE',
      nomMagistrat: 'VALROSE Honorine',
      numeroDeDossier: 2,
      outcome: { comment: null, value: 'VALIDATED' },
      posteActuel: 'Conseillère à la cour d’appel de Lyon',
      posteCible: 'Président de chambre CA AIX EN PROVENCE',
      status: { value: 'DSJ_RESTITUE', dates: [{ year: 2026, month: 6, day: 8 }] },
    },
    id: 'dossier-2',
    priorities: ['ETOILE'],
    rapporteurs: [sessionRapporteurs.bernard, sessionRapporteurs.roche],
  }),

  makeSessionNominationFile({
    content: {
      grade: 'II',
      gradeCible: 'I',
      nomMagistrat: 'AUBRY Gaspard',
      numeroDeDossier: 3,
      observants: ['CSM'],
      posteActuel: 'Juge au tribunal judiciaire de Poitiers',
      posteCible: 'Juge au tribunal judiciaire de BORDEAUX',
      status: { value: 'DSJ_PLANNED', dates: [{ year: 2026, month: 6, day: 1 }] },
    },
    id: 'dossier-3',
    priorities: ['OUTRE_MER'],
    rapporteurs: [sessionRapporteurs.lemoine],
  }),

  makeSessionNominationFile({
    content: {
      grade: 'II',
      gradeCible: 'II',
      nomMagistrat: 'BENALI Sofia',
      numeroDeDossier: 4,
      outcome: { comment: 'Le profil ne correspond pas au poste.', value: 'NON_VALIDATED' },
      posteActuel: 'Substitut du procureur TJ AMIENS',
      posteCible: 'Substitut du procureur TJ LILLE',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'dossier-4',
    rapporteurs: [sessionRapporteurs.roche, sessionRapporteurs.lemoine],
  }),

  makeSessionNominationFile({
    content: {
      grade: 'I',
      gradeCible: 'G3',
      nomMagistrat: 'PEREIRA Lucas',
      numeroDeDossier: 5,
      posteActuel: 'Vice-président TJ TOULON',
      posteCible: 'Premier vice-président TJ MARSEILLE',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'dossier-5',
    rapporteurs: [],
  }),

  makeSessionNominationFile({
    content: {
      grade: 'I',
      gradeCible: 'G2',
      nomMagistrat: 'DELAUNAY Mathis',
      numeroDeDossier: 6,
      posteActuel: 'Juge des enfants TJ RENNES',
      posteCible: 'Vice-président TJ NANTES',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'dossier-6',
    missingEvaluation: true,
    priorities: ['PROFILE'],
    rapporteurs: [],
  }),
];

export const sessionMembres: PaginatedMembreListItemDto['items'] = [
  {
    ...sessionRapporteurs.bernard,
    excludedJuridictions: [{ id: 'juridiction-1', label: 'CA AIX EN PROVENCE' }],
    formation: { id: 'SIEGE', label: 'Siège' },
    status: 'ACTIVE',
  },
];

export const sessionMembreRapports: ListedMembreSessionRapportsDto['items'] = [
  {
    name: 'KOFFI Aminata',
    nominationFileId: 'dossier-1',
    number: 1,
    rapport: { id: 'rapport-1', state: 'READY_TO_SUPPORT' },
  },
  {
    name: 'AUBRY Gaspard',
    nominationFileId: 'dossier-3',
    number: 3,
    rapport: { id: 'rapport-2', state: 'IN_PROGRESS' },
  },
  {
    name: 'BENALI Sofia',
    nominationFileId: 'dossier-4',
    number: 4,
    rapport: { id: 'rapport-3', state: 'SUPPORTED' },
  },
];
