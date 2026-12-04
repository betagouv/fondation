import { DateOnly } from '../../../utils/date-only';

import type { ApplicationMagistratStatus, ApplicationStatus } from './application';

/** what the agents read of the status of an application: a withdrawn one stays listed, inactive */
export const APPLICATION_STATES = ['ACTIVE', 'INACTIVE'] as const;
export type ApplicationState = (typeof APPLICATION_STATES)[number];

const STATE_LABELS: Record<ApplicationState, string> = { ACTIVE: 'Actif', INACTIVE: 'Inactif' };

type StoredDates = { changedAt: Date; status: ApplicationStatus; submittedAt: Date };

export function applicationStateOf(application: StoredDates): {
  /** the day of the last change of an active application, none when it is still as deposited */
  modifiedOn: DateOnly | null;
  status: { id: ApplicationState; label: string };
  withdrawnOn: DateOnly | null;
} {
  const id = application.status === 'WITHDRAWN' ? 'INACTIVE' : 'ACTIVE';
  // to the instant rather than to the day: a change made on the day of the deposit is shown too
  const modified = application.changedAt.getTime() !== application.submittedAt.getTime();
  return {
    modifiedOn: id === 'ACTIVE' && modified ? DateOnly.fromInstantInParis(application.changedAt) : null,
    status: { id, label: STATE_LABELS[id] },
    // a withdrawal is final: its sending is the last change of the application
    withdrawnOn: id === 'INACTIVE' ? DateOnly.fromInstantInParis(application.changedAt) : null,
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
