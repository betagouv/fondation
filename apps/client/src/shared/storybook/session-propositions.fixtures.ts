import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import type { ListedMembreSessionRapportsDto, PaginatedMembreListItemDto } from '@api/types';

/** `user-1` is the membre logged in by `authHandlers` so the membre view shows their own rapports */
const sessionRapporteurs = {
  bernard: { id: 'user-2', firstName: 'Rachel', lastName: 'Bernard' },
  lemoine: { id: 'user-1', firstName: 'Nadia', lastName: 'Lemoine' },
  roche: { id: 'user-3', firstName: 'Antoine', lastName: 'Roche' },
};

export const sessionPropositions = [
  makeSessionProposition({
    content: {
      grade: 'I',
      gradeCible: 'HH',
      issue: { comment: null, value: 'ATTENTE_COMPLEMENT_DSJ' },
      nomMagistrat: 'KOFFI Aminata',
      numeroDeProposition: 1,
      posteActuel: 'Présidente du tribunal judiciaire de VALENCIENNES',
      posteCible: 'Première présidente CA DOUAI',
      status: { value: 'DSJ_PLANNED', dates: [{ year: 2026, month: 6, day: 1 }] },
    },
    hasAttachment: true,
    id: 'proposition-1',
    rapporteurs: [sessionRapporteurs.bernard, sessionRapporteurs.lemoine],
  }),

  makeSessionProposition({
    content: {
      grade: 'I',
      gradeCible: 'HH',
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      lockedReason: 'RESTITUE',
      nomMagistrat: 'VALROSE Honorine',
      numeroDeProposition: 2,
      posteActuel: 'Conseillère à la cour d’appel de Lyon',
      posteCible: 'Président de chambre CA AIX EN PROVENCE',
      status: { value: 'DSJ_RESTITUE', dates: [{ year: 2026, month: 6, day: 8 }] },
    },
    id: 'proposition-2',
    priorities: ['ETOILE'],
    rapporteurs: [sessionRapporteurs.bernard, sessionRapporteurs.roche],
  }),

  makeSessionProposition({
    content: {
      grade: 'II',
      gradeCible: 'I',
      nomMagistrat: 'AUBRY Gaspard',
      numeroDeProposition: 3,
      observantsAnnonces: ['CSM'],
      posteActuel: 'Juge au tribunal judiciaire de Poitiers',
      posteCible: 'Juge au tribunal judiciaire de BORDEAUX',
      status: { value: 'DSJ_PLANNED', dates: [{ year: 2026, month: 6, day: 1 }] },
    },
    id: 'proposition-3',
    priorities: ['OUTRE_MER'],
    rapporteurs: [sessionRapporteurs.lemoine],
  }),

  makeSessionProposition({
    content: {
      grade: 'II',
      gradeCible: 'II',
      issue: { comment: 'Le profil ne correspond pas au poste.', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
      nomMagistrat: 'BENALI Sofia',
      numeroDeProposition: 4,
      posteActuel: 'Substitut du procureur TJ AMIENS',
      posteCible: 'Substitut du procureur TJ LILLE',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'proposition-4',
    rapporteurs: [sessionRapporteurs.roche, sessionRapporteurs.lemoine],
  }),

  makeSessionProposition({
    content: {
      grade: 'I',
      gradeCible: 'G3',
      nomMagistrat: 'PEREIRA Lucas',
      numeroDeProposition: 5,
      posteActuel: 'Vice-président TJ TOULON',
      posteCible: 'Premier vice-président TJ MARSEILLE',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'proposition-5',
    rapporteurs: [],
  }),

  makeSessionProposition({
    content: {
      grade: 'I',
      gradeCible: 'G2',
      nomMagistrat: 'DELAUNAY Mathis',
      numeroDeProposition: 6,
      posteActuel: 'Juge des enfants TJ RENNES',
      posteCible: 'Vice-président TJ NANTES',
      status: { value: 'A_RESTITUER', dates: [] },
    },
    id: 'proposition-6',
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
    number: 1,
    propositionId: 'proposition-1',
    rapport: { id: 'rapport-1', state: 'READY_TO_SUPPORT' },
  },
  {
    name: 'AUBRY Gaspard',
    number: 3,
    propositionId: 'proposition-3',
    rapport: { id: 'rapport-2', state: 'IN_PROGRESS' },
  },
  {
    name: 'BENALI Sofia',
    number: 4,
    propositionId: 'proposition-4',
    rapport: { id: 'rapport-3', state: 'SUPPORTED' },
  },
];
