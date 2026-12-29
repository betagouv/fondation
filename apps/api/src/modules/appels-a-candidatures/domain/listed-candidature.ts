import { DateOnly } from '../../../utils/date-only';

import { type CandidatureMagistratStatus, type CandidatureStatus, closedOn } from './candidature';

/**
 * what the agents read of the status of a candidature: a withdrawn one stays listed, inactive, and one the nomination
 * of its magistrat closed, closed
 */
export const CANDIDATURE_STATES = ['ACTIVE', 'INACTIVE', 'CLOSED'] as const;
export type CandidatureState = (typeof CANDIDATURE_STATES)[number];

/** the badge names the candidature beside the name of the magistrat but not under the column "Statut" of a table */
const STATE_LABELS: Record<CandidatureState, { long: string; short: string }> = {
  ACTIVE: { long: 'Candidature active', short: 'Active' },
  CLOSED: { long: 'Candidature close', short: 'Close' },
  INACTIVE: { long: 'Candidature retirée', short: 'Retirée' },
};

export function listedStatusOf(id: CandidatureState) {
  return { id, label: STATE_LABELS[id].short };
}

type StoredStatus = { status: CandidatureStatus; submittedAt: Date };

/**
 * @param nominatedOn the nomination of the magistrat in the last LOLFI extraction
 * @param on the day the state is read, today in Paris
 */
export function stateOf(
  candidature: StoredStatus,
  nominatedOn: DateOnly | null,
  on: DateOnly,
): CandidatureState {
  if (candidature.status === 'WITHDRAWN') return 'INACTIVE';
  return closedOn(candidature, nominatedOn, on) ? 'CLOSED' : 'ACTIVE';
}

type CountedCandidature = StoredStatus & { magistrat: { nominationDate: Date | null } };

/**
 * a candidature without key left out
 *
 * @param on the day the state is read, today in Paris
 */
export function activeCandidatureCountsBy<Candidature extends CountedCandidature>(
  candidatures: readonly Candidature[],
  keyOf: (candidature: Candidature) => string | null,
  on: DateOnly,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const candidature of candidatures) {
    const key = keyOf(candidature);
    const nominatedOn = DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate);
    if (!key || stateOf(candidature, nominatedOn, on) !== 'ACTIVE') continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

type StoredDates = StoredStatus & { changedAt: Date; replacedAt: Date | null };

/**
 * @param nominatedOn the nomination of the magistrat in the last LOLFI extraction
 * @param on the day the state is read, today in Paris
 */
export function candidatureStateOf(
  candidature: StoredDates,
  nominatedOn: DateOnly | null,
  on: DateOnly,
): {
  closedOn: DateOnly | null;
  /** the day of the last change of a deposited candidature, none while it is as Fondation first received it */
  modifiedOn: DateOnly | null;
  status: { id: CandidatureState; label: string };
  withdrawnOn: DateOnly | null;
} {
  const deposited = candidature.status === 'SUBMITTED';
  const id = stateOf(candidature, nominatedOn, on);
  return {
    closedOn: closedOn(candidature, nominatedOn, on),
    // a withdrawal is final: a deposited candidature was only ever replaced by changes
    modifiedOn:
      deposited && candidature.replacedAt ? DateOnly.fromInstantInParis(candidature.replacedAt) : null,
    status: { id, label: STATE_LABELS[id].long },
    // a withdrawal is final: its sending is the last change of the candidature
    withdrawnOn: deposited ? null : DateOnly.fromInstantInParis(candidature.changedAt),
  };
}

const MAGISTRAT_STATUS_LABELS: Record<CandidatureMagistratStatus, string> = {
  UNVERIFIED: 'Statut non vérifié',
  VERIFIED: 'Statut vérifié',
};

export function magistratStatusOf(id: CandidatureMagistratStatus) {
  return { id, label: MAGISTRAT_STATUS_LABELS[id] };
}

const NAMES = new Intl.Collator('fr', { sensitivity: 'base' });

export type SortedCandidature = {
  id: string;
  magistrat: { firstName: string; lastName: string };
  submittedAt: Date;
};

export const CANDIDATURE_SORT_FIELDS = ['magistrat', 'submittedOn'] as const;
export type CandidatureSorting = {
  sortBy: (typeof CANDIDATURE_SORT_FIELDS)[number] | undefined;
  sortDesc: boolean;
};

/**
 * the order of the SFD by default: the latest day of deposit in Paris first, then by last name and first name. The
 * other key breaks the ties of the one asked, then the id keeps the order the same from one page to the next
 */
export function sortedCandidatures<Candidature extends SortedCandidature>(
  candidatures: readonly Candidature[],
  sorting: CandidatureSorting = { sortBy: undefined, sortDesc: false },
): Candidature[] {
  const { sortBy, sortDesc } = sorting.sortBy
    ? sorting
    : ({ sortBy: 'submittedOn', sortDesc: true } as const);
  const direction = sortDesc ? -1 : 1;
  const dayOf = (candidature: Candidature) =>
    DateOnly.fromInstantInParis(candidature.submittedAt).toDate().getTime();
  const byDay = (a: Candidature, b: Candidature) => dayOf(a) - dayOf(b);
  const byName = (a: Candidature, b: Candidature) =>
    NAMES.compare(a.magistrat.lastName, b.magistrat.lastName) ||
    NAMES.compare(a.magistrat.firstName, b.magistrat.firstName);
  return candidatures.toSorted(
    (a, b) =>
      (sortBy === 'magistrat'
        ? direction * byName(a, b) || byDay(b, a)
        : direction * byDay(a, b) || byName(a, b)) || a.id.localeCompare(b.id),
  );
}
