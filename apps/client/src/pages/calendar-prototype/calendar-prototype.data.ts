// PROTOTYPE FON-959, throwaway: fictitious events, no API
import { addDays, format, getDay, startOfMonth } from 'date-fns';

export const TODAY = new Date(2027, 2, 10);

export const EVENT_TYPES = {
  AUDITION: { color: 'purple-glycine', label: 'Audition' },
  CAR_PARQUET: { color: 'green-archipel', label: 'Séance CAR parquet' },
  CAR_SIEGE_1: { color: 'green-emeraude', label: 'Séance CAR siège 1' },
  CAR_SIEGE_2: { color: 'green-bourgeon', label: 'Séance CAR siège 2' },
  DISCIPLINARY_HEARING: { color: 'pink-macaron', label: 'Audience disciplinaire' },
  GENERAL_MEETING: { color: 'orange-terre-battue', label: 'Réunion générale' },
  NOMINATION_PARQUET: { color: 'brown-caramel', label: 'Séance de nomination parquet' },
  NOMINATION_SIEGE: { color: 'blue-cumulus', label: 'Séance de nomination siège' },
  OTHER: { color: 'beige-gris-galet', label: 'Divers' },
  WORKING_GROUP: { color: 'yellow-tournesol', label: 'Groupe de travail' },
} as const;
export type EventType = keyof typeof EVENT_TYPES;

export type Change = 'CANCELLED' | 'NEW' | 'UPDATED';

export type CalendarEvent = {
  attachments: string[];
  change?: Change;
  date: Date;
  description?: string;
  detail?: string;
  endTime?: string;
  id: string;
  place: string;
  previousDate?: Date;
  recipients: string[];
  session?: string;
  startTime?: string;
  status: 'CANCELLED' | 'DRAFT' | 'PUBLISHED';
  type: EventType;
};

const CSM = 'CSM, salle du Conseil';

/** the nth given weekday (1 = Monday) of a month */
function nthWeekday(month: number, weekday: number, nth: number): Date {
  const first = startOfMonth(new Date(2027, month));
  return addDays(first, ((weekday - getDay(first) + 7) % 7) + (nth - 1) * 7);
}

function event(
  date: Date,
  type: EventType,
  rest: Partial<Omit<CalendarEvent, 'date' | 'id' | 'type'>>,
): CalendarEvent {
  return {
    attachments: [],
    date,
    id: `${type}-${format(date, 'yyyy-MM-dd')}`,
    place: CSM,
    recipients: ['Siège'],
    status: date.getMonth() > 8 ? 'DRAFT' : 'PUBLISHED',
    type,
    ...rest,
  };
}

function yearEvents(): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (let month = 0; month < 12; month++) {
    if (month === 7) continue; // no meeting in August

    const hours = month < 6 ? { endTime: '12:30', startTime: '09:30' } : {};
    events.push(
      event(nthWeekday(month, 2, 1), 'NOMINATION_SIEGE', hours),
      event(nthWeekday(month, 2, 3), 'NOMINATION_SIEGE', hours),
      event(nthWeekday(month, 3, 2), 'NOMINATION_PARQUET', { ...hours, recipients: ['Parquet'] }),
      event(nthWeekday(month, 4, 1), 'CAR_SIEGE_1', {
        recipients: ['CAR siège 1'],
        startTime: month < 6 ? '14:00' : undefined,
      }),
      event(nthWeekday(month, 4, 3), 'CAR_SIEGE_2', {
        recipients: ['CAR siège 2'],
        startTime: month < 6 ? '14:00' : undefined,
      }),
      event(nthWeekday(month, 4, 2), 'CAR_PARQUET', {
        recipients: ['CAR parquet'],
        startTime: month < 6 ? '14:00' : undefined,
      }),
    );
    if (month % 2 === 0)
      events.push(
        event(nthWeekday(month, 3, 3), 'AUDITION', {
          detail: 'présidents de tribunal judiciaire',
          endTime: '17:30',
          startTime: '14:00',
        }),
      );
    if (month % 3 === 2)
      events.push(
        event(nthWeekday(month, 1, 2), 'GENERAL_MEETING', {
          detail: 'réunion trimestrielle',
          recipients: ['Siège', 'Parquet'],
          startTime: '10:00',
        }),
      );
  }
  return events;
}

const MARCH: CalendarEvent[] = [
  event(new Date(2027, 2, 16), 'WORKING_GROUP', {
    change: 'NEW',
    detail: 'déontologie',
    recipients: ['Jean Petit', 'Claire Dubois', 'Marc Lefèvre'],
    startTime: '15:00',
  }),
  event(new Date(2027, 2, 16), 'AUDITION', {
    detail: 'premiers présidents',
    endTime: '18:00',
    startTime: '14:00',
  }),
  event(new Date(2027, 2, 24), 'DISCIPLINARY_HEARING', {
    attachments: ['Convocation.pdf', 'Rôle de l’audience.pdf'],
    change: 'UPDATED',
    description: 'Audience publique. Les membres sont attendus un quart d’heure avant l’ouverture.',
    place: 'Cour de cassation, première chambre civile',
    previousDate: new Date(2027, 2, 22),
    startTime: '09:00',
  }),
  event(new Date(2027, 2, 26), 'OTHER', {
    change: 'CANCELLED',
    detail: 'visite de la cour d’appel de Douai',
    place: 'Autre, cour d’appel de Douai',
    recipients: ['Siège', 'Parquet'],
    status: 'CANCELLED',
  }),
  event(new Date(2027, 2, 30), 'WORKING_GROUP', {
    detail: 'évaluation des chefs de cour',
    recipients: ['Jean Petit', 'Anne Morel'],
    status: 'DRAFT',
  }),
];

export const EVENTS: CalendarEvent[] = [...yearEvents(), ...MARCH]
  .map((item) =>
    item.type === 'NOMINATION_SIEGE' && item.date.getMonth() === 2 && item.date.getDate() === 16
      ? {
          ...item,
          attachments: ['Ordre du jour.pdf'],
          description: 'Examen des propositions de la transparence du 5 février 2027.',
          session: 'Transparence du 5 février 2027',
        }
      : item,
  )
  .sort(
    (a, b) => a.date.getTime() - b.date.getTime() || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'),
  );

const MEMBER_GROUPS = ['Siège', 'CAR siège 1', 'Jean Petit'];

/** what a member of the siège sees: neither drafts nor the events of other groups */
export const MEMBER_EVENTS = EVENTS.filter(
  ({ recipients, status }) =>
    status !== 'DRAFT' && recipients.some((recipient) => MEMBER_GROUPS.includes(recipient)),
);
