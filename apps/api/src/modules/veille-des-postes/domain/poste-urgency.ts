import type { DateOnly } from '../../../utils/date-only';

import {
  type AlertDeadline,
  deadlineOf,
  deadlinesOf,
  type MagistratAlert,
  type PosteAlert,
} from './poste-alert';
import type { PosteStatus } from './poste-status';

export type AskedAlerts = { alert: readonly string[]; deadline: readonly string[] };
export type AssessedPoste = {
  alerts: MagistratAlert[];
  status: { id: PosteStatus };
  vacanceStartDate: DateOnly | null;
};

function ofAsked(asked: AskedAlerts, alert: MagistratAlert): boolean {
  return (
    (asked.alert.length === 0 || asked.alert.includes(alert.id)) &&
    (asked.deadline.length === 0 ||
      deadlinesOf([alert]).some((deadline) => asked.deadline.includes(deadline)))
  );
}

/**
 * the alert and its deadline go together: "retirement within six months" leaves out a retirement in ten
 * months even beside a proposition next month. Without an alert asked a vacant poste is due today and a vacance
 * declared ahead on its start date
 */
export function alertFacetValues(
  asked: AskedAlerts,
  today: DateOnly,
): {
  alert: (alerts: readonly MagistratAlert[]) => PosteAlert[];
  deadline: (poste: AssessedPoste) => AlertDeadline[];
} {
  return {
    alert: (alerts) => alerts.filter((alert) => ofAsked({ ...asked, alert: [] }, alert)).map(({ id }) => id),
    deadline: ({ alerts, status, vacanceStartDate }) => {
      const vacanceDueDate = status.id === 'VACANT' ? today : vacanceStartDate;
      return deadlinesOf([
        ...alerts.filter((alert) => ofAsked({ ...asked, deadline: [] }, alert)),
        ...(vacanceDueDate && asked.alert.length === 0
          ? [{ deadline: deadlineOf(vacanceDueDate, today) }]
          : []),
      ]);
    },
  };
}

/**
 * by urgency: a vacance is due already, then the earliest of a vacance declared ahead and the alerts asked, and
 * the postes occupied without alert last whatever the direction
 */
export function sortedByUrgency<Poste extends AssessedPoste>(
  postes: readonly Poste[],
  asked: AskedAlerts,
  desc: boolean,
): Poste[] {
  const dueTime = (poste: Poste) => {
    if (poste.status.id === 'VACANT') return Number.NEGATIVE_INFINITY;

    const times = [
      poste.vacanceStartDate,
      poste.alerts.find((alert) => ofAsked(asked, alert))?.dueDate,
    ].flatMap((date) => (date ? [date.toDate().getTime()] : []));
    return times.length > 0 ? Math.min(...times) : undefined;
  };

  return postes.toSorted((a, b) => {
    const [aTime, bTime] = [dueTime(a), dueTime(b)];
    if (aTime === undefined || bTime === undefined)
      return Number(aTime === undefined) - Number(bTime === undefined);
    if (aTime === bTime) return 0;
    return (desc ? aTime < bTime : aTime > bTime) ? 1 : -1;
  });
}
