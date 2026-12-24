// PROTOTYPE FON-959, throwaway: fictitious data, no API. Question: what does the home page show of what awaits its reader?
import Accordion from '@codegouvfr/react-dsfr/Accordion';
import Badge from '@codegouvfr/react-dsfr/Badge';
import DocumentSearch from '@codegouvfr/react-dsfr/picto/DocumentSearch';
import JusticeScales from '@codegouvfr/react-dsfr/picto/JusticeScales';
import clsx from 'clsx';
import type { ReactNode } from 'react';

import { EVENT_TYPES } from '../calendar-prototype/calendar-prototype.data';
import { MemberSessionCard } from '@/features/sessions/components/MemberSessionCard';
import { ToggleSwitch } from '@/shared/ui/toggle-switch';

import {
  AUDITIONS,
  MEMBER_HOME_EVENTS,
  MEMBER_SESSIONS,
  SG_HOME_EVENTS,
  TODOS,
  type HomeEvent,
  type Todo,
} from './home-prototype.data';

const POWER_TAB_CLASS =
  'fr-tabs__tab w-full! justify-center bg-(--background-action-low-blue-france) text-(--text-action-high-blue-france) aria-[current=page]:bg-(--background-default-grey) aria-[current=page]:text-(--text-active-blue-france) aria-[current=page]:shadow-[inset_0_2px_0_0_var(--border-active-blue-france)]';

export function MemberHomePrototype() {
  return (
    <div className="grow">
      <div className="bg-(--blue-france-925-125)">
        <div className="fr-container flex flex-col gap-10 pt-12">
          <div>
            <h1 className="fr-h3 text-(--text-title-blue-france)">Bonjour Madame PETIT</h1>
            <p className="fr-text--lg fr-mb-0">Sur quel pouvoir de proposition souhaitez-vous travailler ?</p>
          </div>
          <nav aria-label="Pouvoir de proposition">
            <ul className="fr-tabs__list m-0 gap-6 p-0 [&>li]:flex-1 md:[&>li]:max-w-sm">
              <li>
                <a aria-current="page" className={POWER_TAB_CLASS} href="#gds">
                  Garde des Sceaux
                </a>
              </li>
              <li>
                <a className={POWER_TAB_CLASS} href="#csm">
                  CSM
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <div className="fr-container grid gap-10 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col gap-10 lg:order-last">
          <UpcomingEvents changes={3} events={MEMBER_HOME_EVENTS} />
          <UpcomingAuditions />
        </div>

        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="fr-h5 fr-mb-0">{MEMBER_SESSIONS.length} sessions en cours</h2>
            <ToggleSwitch
              checked={false}
              classes={{ label: 'w-auto! before:mr-3!' }}
              label="Uniquement celles où je suis rapporteur"
              labelPosition="right"
              onChange={() => undefined}
              showCheckedHint={false}
            />
          </div>
          <ul className="m-0 flex list-none flex-col gap-6 p-0">
            {MEMBER_SESSIONS.map(({ dueDate, session }) => (
              <li className="p-0" key={session.id}>
                <MemberSessionCard dueDate={dueDate} session={session} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function SecretariatHomePrototype() {
  return (
    <div className="grow">
      <div className="bg-(--blue-france-925-125)">
        <div className="fr-container flex flex-col gap-6 py-10">
          <div>
            <h1 className="fr-h3 fr-mb-2v text-(--text-title-blue-france)">Bienvenue sur Fondation</h1>
            <p className="fr-text--lg fr-mb-0">Sur quel pouvoir souhaitez-vous travailler ?</p>
          </div>
          <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2">
            <PowerCard pictogram={<JusticeScales aria-hidden height="56" width="56" />}>
              Pouvoir de proposition GDS
            </PowerCard>
            <PowerCard pictogram={<DocumentSearch aria-hidden height="56" width="56" />}>
              Pouvoir de proposition CSM
            </PowerCard>
          </ul>
        </div>
      </div>

      <div className="fr-container grid gap-10 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <section>
          <h2 className="fr-h5 fr-mb-4v">À traiter</h2>
          <div className="fr-accordions-group">
            {TODOS.map((todo, index) => (
              <TodoRow isOpened={index === 2} key={todo.label} todo={todo} />
            ))}
          </div>
        </section>
        <UpcomingEvents events={SG_HOME_EVENTS} />
      </div>
    </div>
  );
}

function PowerCard(props: { children: ReactNode; pictogram: ReactNode }) {
  return (
    <li className="fr-enlarge-link relative flex items-center gap-6 bg-(--background-default-grey) p-0 pr-6">
      <span className="flex h-24 w-28 items-center justify-center bg-(--background-alt-blue-france)">
        {props.pictogram}
      </span>
      <h2 className="fr-h6 fr-mb-0 grow">
        <a className="text-(--text-title-blue-france)" href="#power">
          {props.children}
        </a>
      </h2>
      <span aria-hidden className="fr-icon-arrow-right-line text-(--text-action-high-blue-france)" />
    </li>
  );
}

function TodoRow(props: { isOpened: boolean; todo: Todo }) {
  const { count, items, label } = props.todo;

  return (
    <Accordion
      defaultExpanded={props.isOpened}
      label={
        <span className="flex w-full items-center gap-3">
          <Badge as="span" className="min-w-8 justify-center" noIcon severity="info">
            {count}
          </Badge>
          {label}
        </span>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {items.map((item) => (
          <li className="flex flex-wrap items-baseline justify-between gap-x-4 p-0" key={item.name}>
            <a className="fr-link" href="#session">
              {item.name}
            </a>
            <span className="text-sm text-(--text-mention-grey)">{item.detail}</span>
          </li>
        ))}
      </ul>
    </Accordion>
  );
}

function DayBox(props: { day: string; month: string; weekday: string }) {
  return (
    <span className="w-12 shrink-0 text-center text-xs leading-4 text-(--text-mention-grey)">
      <span className="block">{props.weekday}</span>
      <strong className="block text-xl leading-6 text-(--text-title-grey)">{props.day}</strong>
      <span className="block">{props.month}</span>
    </span>
  );
}

function UpcomingEvents(props: { changes?: number; events: HomeEvent[] }) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="fr-h5 fr-mb-2v">Prochains événements</h2>
        <a className="fr-link fr-link--sm shrink-0" href="#agenda">
          Voir l’agenda
        </a>
      </div>
      {props.changes !== undefined && (
        <p className="fr-mb-2v bg-(--background-alt-blue-france) px-3 py-2 text-sm">
          <a className="fr-link fr-link--sm" href="#changes">
            {props.changes} changements depuis votre dernière visite
          </a>
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {props.events.map((event) => (
          <EventRow event={event} key={`${event.day}-${event.type}`} />
        ))}
      </ul>
    </section>
  );
}

function EventRow(props: { event: HomeEvent }) {
  const { event } = props;
  const { color, label } = EVENT_TYPES[event.type];

  return (
    <li className="flex gap-3 border-b border-(--border-default-grey) py-3">
      <DayBox day={event.day} month={event.month} weekday={event.weekday} />
      <span className="flex min-w-0 flex-col items-start gap-1">
        {event.change && (
          <Badge
            as="span"
            noIcon
            severity={event.change === 'Annulé' ? 'error' : event.change === 'Nouveau' ? 'new' : 'info'}
            small
          >
            {event.change}
          </Badge>
        )}
        <span className={clsx('text-sm', event.change === 'Annulé' && 'line-through')}>
          <span
            className="rounded border-l-4 px-2 py-0.5 font-medium"
            style={{
              background: `var(--background-contrast-${color})`,
              borderColor: `var(--border-default-${color})`,
              color: `var(--text-label-${color})`,
            }}
          >
            {event.typeLabel ?? label}
          </span>
          {event.detail && <span className="mt-1 block font-medium">{event.detail}</span>}
        </span>
        <span className="text-xs leading-5 text-(--text-mention-grey)">
          {event.hours} · {event.place}
          {event.previousDate && <span className="block">Au lieu du {event.previousDate}</span>}
          {event.recipients && <span className="block">{event.recipients}</span>}
        </span>
      </span>
    </li>
  );
}

function UpcomingAuditions() {
  return (
    <section>
      <h2 className="fr-h5 fr-mb-0">Mes prochaines auditions</h2>
      <ul className="m-0 list-none p-0">
        {AUDITIONS.map((audition) => (
          <li className="flex gap-3 border-b border-(--border-default-grey) py-3" key={audition.magistrat}>
            <DayBox day={audition.day} month="mars" weekday={audition.weekday} />
            <span className="flex flex-col items-start gap-0.5 text-sm">
              <a className="fr-link fr-link--sm font-medium" href="#file">
                {audition.magistrat}
              </a>
              <span className="text-xs leading-5 text-(--text-mention-grey)">
                {audition.time} · {audition.position}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
