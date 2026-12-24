import type { EventType } from '../calendar-prototype/calendar-prototype.data';
// PROTOTYPE FON-959, throwaway: fictitious data, as on Wednesday 10 March 2027
import type { ListedMemberSession } from '@queries/members.queries';

export type HomeEvent = {
  change?: 'Annulé' | 'Modifié' | 'Nouveau';
  day: string;
  detail?: string;
  hours: string;
  month: string;
  place: string;
  previousDate?: string;
  recipients?: string;
  type: EventType;
  typeLabel?: string;
  weekday: string;
};

export const MEMBER_HOME_EVENTS: HomeEvent[] = [
  {
    day: '16',
    hours: '9 h 30 – 12 h 30',
    month: 'mars',
    place: 'CSM, Salle du Conseil',
    type: 'NOMINATION_SIEGE',
    weekday: 'mar.',
  },
  {
    day: '17',
    detail: 'premiers présidents',
    hours: '14 h 00 – 18 h 00',
    month: 'mars',
    place: 'CSM, Salle du Conseil',
    type: 'AUDITION',
    weekday: 'mer.',
  },
  {
    change: 'Nouveau',
    day: '18',
    detail: 'déontologie',
    hours: '15 h 00',
    month: 'mars',
    place: 'CSM, Salle de la bibliothèque',
    type: 'WORKING_GROUP',
    weekday: 'jeu.',
  },
  {
    change: 'Modifié',
    day: '24',
    hours: '9 h 00',
    month: 'mars',
    place: 'Cour de cassation, chambre commerciale',
    previousDate: '22 mars',
    type: 'DISCIPLINARY_HEARING',
    typeLabel: 'Audience disciplinaire siège',
    weekday: 'mer.',
  },
  {
    change: 'Annulé',
    day: '26',
    detail: 'visite de la cour d’appel de Douai',
    hours: 'Horaire à préciser',
    month: 'mars',
    place: 'Cour d’appel de Douai',
    type: 'OTHER',
    weekday: 'ven.',
  },
];

export const SG_HOME_EVENTS: HomeEvent[] = [
  {
    day: '11',
    hours: '14 h 00',
    month: 'mars',
    place: 'CSM, Salle de la bibliothèque',
    recipients: 'CAR parquet',
    type: 'CAR_PARQUET',
    weekday: 'jeu.',
  },
  {
    day: '16',
    hours: '9 h 30 – 12 h 30',
    month: 'mars',
    place: 'CSM, Salle du Conseil',
    recipients: 'Siège',
    type: 'NOMINATION_SIEGE',
    weekday: 'mar.',
  },
  {
    day: '17',
    detail: 'premiers présidents',
    hours: '14 h 00 – 18 h 00',
    month: 'mars',
    place: 'CSM, Salle du Conseil',
    recipients: 'Siège',
    type: 'AUDITION',
    weekday: 'mer.',
  },
  {
    day: '18',
    detail: 'déontologie',
    hours: '15 h 00',
    month: 'mars',
    place: 'CSM, Salle de la bibliothèque',
    recipients: 'Jean Petit, Claire Dubois, Marc Lefèvre',
    type: 'WORKING_GROUP',
    weekday: 'jeu.',
  },
  {
    day: '24',
    hours: '9 h 00',
    month: 'mars',
    place: 'Cour de cassation, chambre commerciale',
    recipients: 'Siège',
    type: 'DISCIPLINARY_HEARING',
    typeLabel: 'Audience disciplinaire siège',
    weekday: 'mer.',
  },
];

export const AUDITIONS = [
  {
    day: '17',
    magistrat: 'Claire FONTAINE',
    position: 'première présidente, cour d’appel de Rouen',
    time: '14 h 45',
    weekday: 'mer.',
  },
  {
    day: '17',
    magistrat: 'Thomas GARNIER',
    position: 'observant sur le dossier de Claire FONTAINE',
    time: '15 h 30',
    weekday: 'mer.',
  },
];

const NO_REPORT = { IN_PROGRESS: 0, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 0 };

export const MEMBER_SESSIONS: { dueDate: string; session: ListedMemberSession }[] = [
  {
    dueDate: 'Échéance : mardi 16 mars 2027',
    session: {
      date: { day: 5, month: 2, year: 2027 },
      fileCount: 6,
      formation: 'SIEGE',
      id: 'february',
      isAffected: true,
      name: 'Transparence du 5 février 2027',
      propositionCount: 84,
      reportCounts: { IN_PROGRESS: 2, NEW: 1, READY_TO_SUPPORT: 2, SUPPORTED: 1 },
    },
  },
  {
    dueDate: 'Échéance : mardi 6 avril 2027',
    session: {
      date: { day: 19, month: 2, year: 2027 },
      fileCount: 2,
      formation: 'SIEGE',
      id: 'auditeurs',
      isAffected: true,
      name: 'Auditeurs de justice',
      propositionCount: 62,
      reportCounts: { ...NO_REPORT, NEW: 2 },
    },
  },
  {
    dueDate: 'Échéance à préciser',
    session: {
      date: { day: 5, month: 3, year: 2027 },
      fileCount: 0,
      formation: 'SIEGE',
      id: 'march',
      isAffected: false,
      name: 'Transparence du 5 mars 2027',
      propositionCount: 41,
      reportCounts: NO_REPORT,
    },
  },
];

export type Todo = { count: number; items: { detail: string; name: string }[]; label: string };

export const TODOS: Todo[] = [
  {
    count: 1,
    items: [{ detail: '38 propositions', name: 'Transparence du 9 mars 2027' }],
    label: 'Nouvelle session à valider',
  },
  {
    count: 1,
    items: [{ detail: 'Modifiées le 9 mars', name: 'Auditeurs de justice' }],
    label: 'Session dont les affectations ne sont pas publiées',
  },
  {
    count: 5,
    items: [
      { detail: '3 auditions · échéance le 16 mars', name: 'Transparence du 5 février 2027' },
      { detail: '2 auditions · échéance le 6 avril', name: 'Transparence du 12 février 2027' },
    ],
    label: 'Auditions à prévoir',
  },
  {
    count: 2,
    items: [{ detail: '2 auditions', name: 'Transparence du 5 février 2027' }],
    label: 'Auditions fixées, non publiées aux membres',
  },
  {
    count: 1,
    items: [{ detail: '18 mars 2027', name: 'Notice de restitution, siège' }],
    label: 'Notice validée, à présenter à la DSJ',
  },
  {
    count: 4,
    items: [{ detail: 'Octobre à décembre', name: 'Voir les brouillons' }],
    label: 'Événements de l’agenda en brouillon',
  },
];
