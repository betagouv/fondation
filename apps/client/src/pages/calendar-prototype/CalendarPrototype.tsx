// PROTOTYPE FON-959, throwaway. Question: how does one read a year of events?
// Three structures behind one switch: a month grid, a year list, twelve small months beside one month's list.
import Badge from '@codegouvfr/react-dsfr/Badge';
import Button from '@codegouvfr/react-dsfr/Button';
import { SegmentedControl } from '@codegouvfr/react-dsfr/SegmentedControl';
import clsx from 'clsx';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { fr } from 'date-fns/locale';
import { useEffect, useState } from 'react';

import { DropdownFilter } from '@/shared/ui/DropdownFilter';
import { PageContentLayout } from '@/shared/ui/PageContentLayout';
import { SidePanel } from '@/shared/ui/side-panel';

import {
  EVENT_TYPES,
  EVENTS,
  MEMBER_EVENTS,
  TODAY,
  type CalendarEvent,
  type Change,
  type EventType,
} from './calendar-prototype.data';

export const VIEWS = ['month', 'list', 'year'] as const;
export type View = (typeof VIEWS)[number];

const MONTHS = Array.from({ length: 12 }, (_, month) => new Date(2027, month));
const CHANGE_LABELS: Record<Change, string> = { CANCELLED: 'Annulé', NEW: 'Nouveau', UPDATED: 'Modifié' };

const label = (date: Date, pattern: string) => format(date, pattern, { locale: fr });
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const hours = ({ endTime, startTime }: CalendarEvent) =>
  !startTime
    ? 'Horaire à préciser'
    : [startTime, endTime]
        .filter((time) => time !== undefined)
        .map((time) => time.replace(':', ' h '))
        .join(' – ');

const eventColors = (type: EventType) => {
  const { color } = EVENT_TYPES[type];
  return {
    background: `var(--background-contrast-${color})`,
    borderColor: `var(--border-default-${color})`,
    color: `var(--text-label-${color})`,
  };
};

const weeksOf = (month: Date) =>
  eachDayOfInterval({
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
  });

export function CalendarPrototype(props: { role: 'member' | 'secretariat'; view: View }) {
  const isSg = props.role === 'secretariat';
  const [view, setView] = useState<View>(props.view);
  const [month, setMonth] = useState(startOfMonth(TODAY));
  const [types, setTypes] = useState<string[]>([]);
  const [opened, setOpened] = useState<CalendarEvent>();
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const all = isSg ? EVENTS : MEMBER_EVENTS;
  const events = types.length === 0 ? all : all.filter(({ type }) => types.includes(type));
  const open = (event: CalendarEvent) => {
    setOpened(event);
    setIsPanelOpen(true);
  };

  return (
    <PageContentLayout>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="fr-h3 fr-mb-0">Agenda</h1>
        {isSg && <Button iconId="fr-icon-add-line">Créer un événement</Button>}
      </div>
      {!isSg && <Changes events={all.filter(({ change }) => change !== undefined)} onOpen={open} />}

      <div className="fr-my-6v flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {view === 'month' ? (
            <>
              <Button
                iconId="fr-icon-arrow-left-s-line"
                onClick={() => setMonth(addMonths(month, -1))}
                priority="tertiary"
                size="small"
                title="Mois précédent"
              />
              <Button
                iconId="fr-icon-arrow-right-s-line"
                onClick={() => setMonth(addMonths(month, 1))}
                priority="tertiary"
                size="small"
                title="Mois suivant"
              />
              <Button onClick={() => setMonth(startOfMonth(TODAY))} priority="tertiary" size="small">
                Aujourd’hui
              </Button>
              <h2 className="fr-h5 fr-mb-0 fr-ml-2v">{capitalize(label(month, 'MMMM yyyy'))}</h2>
            </>
          ) : (
            <>
              <Button iconId="fr-icon-arrow-left-s-line" priority="tertiary" size="small" title="2026" />
              <Button iconId="fr-icon-arrow-right-s-line" priority="tertiary" size="small" title="2028" />
              <h2 className="fr-h5 fr-mb-0 fr-ml-2v">2027</h2>
            </>
          )}
        </div>
        <div className="flex items-center gap-4">
          <DropdownFilter
            onSelectionChange={setTypes}
            options={Object.entries(EVENT_TYPES).map(([value, type]) => ({ label: type.label, value }))}
            selectedValues={types}
            tagName="Type d’événement"
          />
          <SegmentedControl
            hideLegend
            legend="Affichage"
            segments={[
              {
                label: 'Mois',
                nativeInputProps: { checked: view === 'month', onChange: () => setView('month') },
              },
              {
                label: 'Liste de l’année',
                nativeInputProps: { checked: view === 'list', onChange: () => setView('list') },
              },
              {
                label: '12 mois',
                nativeInputProps: { checked: view === 'year', onChange: () => setView('year') },
              },
            ]}
            small
          />
        </div>
      </div>

      {view === 'month' && <MonthGrid events={events} month={month} onOpen={open} />}
      {view === 'list' && <YearList events={events} onOpen={open} />}
      {view === 'year' && <TwelveMonths events={events} month={month} onOpen={open} onSelect={setMonth} />}

      <SidePanel
        ariaLabel="Détail de l’événement"
        header={<span className="fr-h6 fr-mb-0 pl-4">Détail de l’événement</span>}
        onClose={() => setIsPanelOpen(false)}
        open={isPanelOpen}
      >
        {opened && <EventDetails event={opened} isSg={isSg} />}
      </SidePanel>
    </PageContentLayout>
  );
}

function ChangeBadge(props: { change: Change }) {
  return (
    <Badge
      as="span"
      noIcon
      severity={props.change === 'CANCELLED' ? 'error' : props.change === 'NEW' ? 'new' : 'info'}
      small
    >
      {CHANGE_LABELS[props.change]}
    </Badge>
  );
}

function TypeTag(props: { event: CalendarEvent }) {
  return (
    <span
      className="rounded border-l-4 px-2 py-0.5 text-sm font-medium"
      style={eventColors(props.event.type)}
    >
      {EVENT_TYPES[props.event.type].label}
    </span>
  );
}

function Changes(props: { events: CalendarEvent[]; onOpen: (event: CalendarEvent) => void }) {
  return (
    <section className="fr-mt-4v rounded border border-(--border-default-grey) bg-(--background-alt-blue-france) p-4">
      <h2 className="fr-text--md fr-mb-2v font-bold">Depuis votre dernière visite</h2>
      <ul className="flex flex-col gap-2">
        {props.events.map((event) => (
          <li className="flex flex-wrap items-center gap-3" key={event.id}>
            <ChangeBadge change={event.change!} />
            <button className="fr-link text-left" onClick={() => props.onOpen(event)} type="button">
              {EVENT_TYPES[event.type].label}
              {event.detail && ` : ${event.detail}`}
            </button>
            <span className="text-sm text-(--text-mention-grey)">
              {capitalize(label(event.date, 'EEEE d MMMM'))}
              {event.previousDate && ` (au lieu du ${label(event.previousDate, 'd MMMM')})`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MonthGrid(props: { events: CalendarEvent[]; month: Date; onOpen: (event: CalendarEvent) => void }) {
  const days = weeksOf(props.month);

  return (
    <div className="overflow-hidden rounded border border-(--border-default-grey)">
      <div className="grid grid-cols-[repeat(5,minmax(0,1fr))_4rem_4rem] bg-(--background-alt-grey)">
        {days.slice(0, 7).map((day) => (
          <div className="px-2 py-2 text-sm font-bold" key={day.toISOString()}>
            {capitalize(label(day, day.getDay() % 6 === 0 ? 'EEE' : 'EEEE'))}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(5,minmax(0,1fr))_4rem_4rem]">
        {days.map((day) => {
          const dayEvents = props.events.filter((event) => isSameDay(event.date, day));
          const isToday = isSameDay(day, TODAY);
          return (
            <div
              className={clsx(
                'flex min-h-28 flex-col gap-1 border-t border-r border-(--border-default-grey) p-1',
                (!isSameMonth(day, props.month) || day.getDay() % 6 === 0) && 'bg-(--background-alt-grey)',
              )}
              key={day.toISOString()}
            >
              <span
                className={clsx(
                  'flex size-7 items-center justify-center text-sm',
                  isToday &&
                    'rounded-full bg-(--background-action-high-blue-france) font-bold text-(--text-inverted-blue-france)',
                  !isSameMonth(day, props.month) && 'text-(--text-mention-grey)',
                )}
              >
                {day.getDate()}
              </span>
              {dayEvents.slice(0, 3).map((event) => (
                <button
                  className={clsx(
                    'w-full rounded border-l-4 px-1.5 py-1 text-left text-xs leading-4',
                    event.status === 'DRAFT' && 'border border-dashed',
                  )}
                  key={event.id}
                  onClick={() => props.onOpen(event)}
                  style={eventColors(event.type)}
                  type="button"
                >
                  <span className="flex justify-between gap-1">
                    <span>{event.startTime ?? '—'}</span>
                    {event.status === 'DRAFT' && <span>Brouillon</span>}
                    {event.change && <strong>{CHANGE_LABELS[event.change]}</strong>}
                  </span>
                  <span
                    className={clsx(
                      'line-clamp-2 font-medium',
                      event.status === 'CANCELLED' && 'line-through',
                    )}
                  >
                    {EVENT_TYPES[event.type].label}
                    {event.detail && ` : ${event.detail}`}
                  </span>
                </button>
              ))}
              {dayEvents.length > 3 && <span className="text-xs">+ {dayEvents.length - 3} autres</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EventRow(props: { event: CalendarEvent; onOpen: (event: CalendarEvent) => void }) {
  const { event } = props;

  return (
    <li
      className={clsx(
        'grid grid-cols-[4rem_1fr_auto] items-center gap-4 border-b border-(--border-default-grey) py-3',
        isBefore(event.date, TODAY) && 'opacity-60',
      )}
    >
      <span className="text-center leading-5">
        <span className="block text-sm text-(--text-mention-grey)">{label(event.date, 'EEE')}</span>
        <strong className="text-xl">{event.date.getDate()}</strong>
      </span>
      <span className="flex flex-col items-start gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <button
            className={clsx('text-left', event.status === 'CANCELLED' && 'line-through')}
            onClick={() => props.onOpen(event)}
            type="button"
          >
            <TypeTag event={event} />
            {event.detail && <span className="fr-ml-2v font-medium">{event.detail}</span>}
          </button>
          {event.change && <ChangeBadge change={event.change} />}
          {event.status === 'DRAFT' && (
            <Badge as="span" small>
              Brouillon
            </Badge>
          )}
        </span>
        <span className="text-sm text-(--text-mention-grey)">
          {hours(event)} · {event.place}
        </span>
      </span>
      <span className="text-sm text-(--text-mention-grey)">{event.recipients.join(', ')}</span>
    </li>
  );
}

function YearList(props: { events: CalendarEvent[]; onOpen: (event: CalendarEvent) => void }) {
  useEffect(() => {
    document.getElementById(`month-${TODAY.getMonth()}`)?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <div className="grid grid-cols-[11rem_1fr] gap-8">
      <nav aria-label="Mois" className="sticky top-4 self-start">
        <ul className="flex flex-col">
          {MONTHS.map((month) => (
            <li key={month.getMonth()}>
              <a
                className={clsx(
                  'flex justify-between bg-none! px-3 py-1.5 text-sm',
                  isSameMonth(month, TODAY) &&
                    'border-l-4 border-(--border-active-blue-france) font-bold text-(--text-active-blue-france)',
                )}
                href={`#month-${month.getMonth()}`}
              >
                {capitalize(label(month, 'MMMM'))}
                <span>{props.events.filter(({ date }) => isSameMonth(date, month)).length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div>
        {MONTHS.map((month) => {
          const events = props.events.filter(({ date }) => isSameMonth(date, month));
          return (
            <section className="fr-mb-8v" id={`month-${month.getMonth()}`} key={month.getMonth()}>
              <h3 className="fr-h6 fr-mb-0 sticky top-0 bg-(--background-default-grey) py-2">
                {capitalize(label(month, 'MMMM yyyy'))}
              </h3>
              {events.length === 0 && <p className="fr-mb-0 text-sm">Aucun événement</p>}
              <ul>
                {events.map((event) => (
                  <EventRow event={event} key={event.id} onOpen={props.onOpen} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TwelveMonths(props: {
  events: CalendarEvent[];
  month: Date;
  onOpen: (event: CalendarEvent) => void;
  onSelect: (month: Date) => void;
}) {
  const shownTypes = [...new Set(props.events.map(({ type }) => type))];

  return (
    <div className="grid grid-cols-[1fr_24rem] gap-8">
      <div>
        <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">
          {MONTHS.map((month) => (
            <button
              aria-pressed={isSameMonth(month, props.month)}
              className={clsx(
                'flex flex-col justify-start rounded border p-2 text-left',
                isSameMonth(month, props.month)
                  ? 'border-2 border-(--border-active-blue-france)'
                  : 'border-(--border-default-grey)',
              )}
              key={month.getMonth()}
              onClick={() => props.onSelect(month)}
              type="button"
            >
              <span className="fr-mb-1v block text-sm font-bold">{capitalize(label(month, 'MMMM'))}</span>
              <span className="grid grid-cols-7 gap-0.5 text-center text-xs">
                {weeksOf(month).map((day) => {
                  const event = props.events.find(
                    ({ date, status }) => isSameDay(date, day) && status !== 'CANCELLED',
                  );
                  return (
                    <span
                      className={clsx(
                        'rounded-sm py-0.5',
                        !isSameMonth(day, month) && 'invisible',
                        isSameDay(day, TODAY) && 'outline-2 outline-(--border-active-blue-france)',
                      )}
                      key={day.toISOString()}
                      style={
                        event && {
                          background: eventColors(event.type).borderColor,
                          color: 'var(--text-inverted-grey)',
                          fontWeight: 700,
                        }
                      }
                    >
                      {day.getDate()}
                    </span>
                  );
                })}
              </span>
            </button>
          ))}
        </div>
        <ul className="fr-mt-4v flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {shownTypes.map((type) => (
            <li className="flex items-center gap-1" key={type}>
              <span className="size-3 rounded-sm" style={{ background: eventColors(type).borderColor }} />
              {EVENT_TYPES[type].label}
            </li>
          ))}
        </ul>
      </div>
      <section>
        <h3 className="fr-h6 fr-mb-0">{capitalize(label(props.month, 'MMMM yyyy'))}</h3>
        <ul>
          {props.events
            .filter(({ date }) => isSameMonth(date, props.month))
            .map((event) => (
              <li className="border-b border-(--border-default-grey) py-2" key={event.id}>
                <button className="w-full text-left" onClick={() => props.onOpen(event)} type="button">
                  <span className="fr-mb-1v block text-sm text-(--text-mention-grey)">
                    {capitalize(label(event.date, 'EEEE d'))} · {hours(event)}
                  </span>
                  <span className={clsx(event.status === 'CANCELLED' && 'line-through')}>
                    <TypeTag event={event} />
                  </span>
                  {event.detail && <span className="fr-mt-1v block text-sm">{event.detail}</span>}
                </button>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}

function EventDetails(props: { event: CalendarEvent; isSg: boolean }) {
  const { event, isSg } = props;
  const rows = [
    ['Date', capitalize(label(event.date, 'EEEE d MMMM yyyy'))],
    ['Horaire', hours(event)],
    ['Lieu', event.place],
    ['Destinataires', event.recipients.join(', ')],
  ];

  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <TypeTag event={event} />
        {event.change && <ChangeBadge change={event.change} />}
      </div>
      {event.detail && <h2 className="fr-h5 fr-mb-0">{capitalize(event.detail)}</h2>}
      {event.previousDate && (
        <p className="fr-mb-0 text-sm">
          Cet événement était prévu le {label(event.previousDate, 'EEEE d MMMM')}.
        </p>
      )}
      <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
        {rows.map(([term, value]) => (
          <div className="contents" key={term}>
            <dt className="font-bold">{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {event.description && <p className="fr-mb-0">{event.description}</p>}
      {event.session && (
        <a className="fr-link fr-icon-arrow-right-line fr-link--icon-right" href="#session">
          {event.session}
        </a>
      )}
      {event.attachments.length > 0 && (
        <div>
          <h3 className="fr-text--md fr-mb-1v font-bold">Pièces jointes</h3>
          <ul>
            {event.attachments.map((name) => (
              <li key={name}>
                <a className="fr-link fr-icon-download-line fr-link--icon-left" href="#file">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {isSg && (
        <div className="flex gap-2">
          <Button priority="secondary">Modifier</Button>
          {event.status === 'DRAFT' && <Button>Publier</Button>}
          {event.status === 'PUBLISHED' && <Button priority="tertiary">Annuler l’événement</Button>}
        </div>
      )}
    </div>
  );
}
