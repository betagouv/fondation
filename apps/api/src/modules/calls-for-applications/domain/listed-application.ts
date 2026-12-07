import { DateOnly } from '../../../utils/date-only';

import { type ApplicationMagistratStatus, type ApplicationStatus, closedOn } from './application';

/**
 * what the agents read of the status of an application: a withdrawn one stays listed, inactive, and one the nomination
 * of its magistrat closed, closed
 */
export const APPLICATION_STATES = ['ACTIVE', 'INACTIVE', 'CLOSED'] as const;
export type ApplicationState = (typeof APPLICATION_STATES)[number];

const STATE_LABELS: Record<ApplicationState, string> = {
  ACTIVE: 'Actif',
  CLOSED: 'Clos',
  INACTIVE: 'Inactif',
};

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
    status: { id, label: STATE_LABELS[id] },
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

type SortedApplication = {
  id: string;
  magistrat: { firstName: string; lastName: string };
  submittedAt: Date;
};

/**
 * the order of the SFD: the latest day of deposit in Paris first, then by last name and first name, then by id so
 * that the order stays the same from one page to the next
 */
export function sortedApplications<Application extends SortedApplication>(
  applications: readonly Application[],
): Application[] {
  const dayOf = (application: Application) =>
    DateOnly.fromInstantInParis(application.submittedAt).toDate().getTime();
  return applications.toSorted(
    (a, b) =>
      dayOf(b) - dayOf(a) ||
      NAMES.compare(a.magistrat.lastName, b.magistrat.lastName) ||
      NAMES.compare(a.magistrat.firstName, b.magistrat.firstName) ||
      a.id.localeCompare(b.id),
  );
}
