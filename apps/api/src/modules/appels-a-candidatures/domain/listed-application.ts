import { DateOnly } from '../../../utils/date-only';

import { type ApplicationMagistratStatus, type ApplicationStatus, closedOn } from './application';

/**
 * what the agents read of the status of an application: a withdrawn one stays listed, inactive, and one the nomination
 * of its magistrat closed, closed
 */
export const APPLICATION_STATES = ['ACTIVE', 'INACTIVE', 'CLOSED'] as const;
export type ApplicationState = (typeof APPLICATION_STATES)[number];

/** the badge names the application beside the name of the magistrat but not under the column "Statut" of a table */
const STATE_LABELS: Record<ApplicationState, { long: string; short: string }> = {
  ACTIVE: { long: 'Candidature active', short: 'Active' },
  CLOSED: { long: 'Candidature close', short: 'Close' },
  INACTIVE: { long: 'Candidature retirée', short: 'Retirée' },
};

export function listedStatusOf(id: ApplicationState) {
  return { id, label: STATE_LABELS[id].short };
}

type StoredStatus = { status: ApplicationStatus; submittedAt: Date };

/**
 * @param nominatedOn the nomination of the magistrat in the last LOLFI extraction
 * @param on the day the state is read, today in Paris
 */
export function stateOf(
  application: StoredStatus,
  nominatedOn: DateOnly | null,
  on: DateOnly,
): ApplicationState {
  if (application.status === 'WITHDRAWN') return 'INACTIVE';
  return closedOn(application, nominatedOn, on) ? 'CLOSED' : 'ACTIVE';
}

type CountedApplication = StoredStatus & { magistrat: { nominationDate: Date | null } };

/**
 * an application without key left out
 *
 * @param on the day the state is read, today in Paris
 */
export function activeApplicationCountsBy<Application extends CountedApplication>(
  applications: readonly Application[],
  keyOf: (application: Application) => string | null,
  on: DateOnly,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const application of applications) {
    const key = keyOf(application);
    const nominatedOn = DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate);
    if (!key || stateOf(application, nominatedOn, on) !== 'ACTIVE') continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

type StoredDates = StoredStatus & { changedAt: Date; replacedAt: Date | null };

/**
 * @param nominatedOn the nomination of the magistrat in the last LOLFI extraction
 * @param on the day the state is read, today in Paris
 */
export function applicationStateOf(
  application: StoredDates,
  nominatedOn: DateOnly | null,
  on: DateOnly,
): {
  closedOn: DateOnly | null;
  /** the day of the last change of a deposited application, none while it is as Fondation first received it */
  modifiedOn: DateOnly | null;
  status: { id: ApplicationState; label: string };
  withdrawnOn: DateOnly | null;
} {
  const deposited = application.status === 'SUBMITTED';
  const id = stateOf(application, nominatedOn, on);
  return {
    closedOn: closedOn(application, nominatedOn, on),
    // a withdrawal is final: a deposited application was only ever replaced by changes
    modifiedOn:
      deposited && application.replacedAt ? DateOnly.fromInstantInParis(application.replacedAt) : null,
    status: { id, label: STATE_LABELS[id].long },
    // a withdrawal is final: its sending is the last change of the application
    withdrawnOn: deposited ? null : DateOnly.fromInstantInParis(application.changedAt),
  };
}

const MAGISTRAT_STATUS_LABELS: Record<ApplicationMagistratStatus, string> = {
  UNVERIFIED: 'Statut non vérifié',
  VERIFIED: 'Statut vérifié',
};

export function magistratStatusOf(id: ApplicationMagistratStatus) {
  return { id, label: MAGISTRAT_STATUS_LABELS[id] };
}

const NAMES = new Intl.Collator('fr', { sensitivity: 'base' });

export type SortedApplication = {
  id: string;
  magistrat: { firstName: string; lastName: string };
  submittedAt: Date;
};

export const APPLICATION_SORT_FIELDS = ['magistrat', 'submittedOn'] as const;
export type ApplicationSorting = {
  sortBy: (typeof APPLICATION_SORT_FIELDS)[number] | undefined;
  sortDesc: boolean;
};

/**
 * the order of the SFD by default: the latest day of deposit in Paris first, then by last name and first name. The
 * other key breaks the ties of the one asked, then the id keeps the order the same from one page to the next
 */
export function sortedApplications<Application extends SortedApplication>(
  applications: readonly Application[],
  sorting: ApplicationSorting = { sortBy: undefined, sortDesc: false },
): Application[] {
  const { sortBy, sortDesc } = sorting.sortBy
    ? sorting
    : ({ sortBy: 'submittedOn', sortDesc: true } as const);
  const direction = sortDesc ? -1 : 1;
  const dayOf = (application: Application) =>
    DateOnly.fromInstantInParis(application.submittedAt).toDate().getTime();
  const byDay = (a: Application, b: Application) => dayOf(a) - dayOf(b);
  const byName = (a: Application, b: Application) =>
    NAMES.compare(a.magistrat.lastName, b.magistrat.lastName) ||
    NAMES.compare(a.magistrat.firstName, b.magistrat.firstName);
  return applications.toSorted(
    (a, b) =>
      (sortBy === 'magistrat'
        ? direction * byName(a, b) || byDay(b, a)
        : direction * byDay(a, b) || byName(a, b)) || a.id.localeCompare(b.id),
  );
}
