import type { DateOnly } from '../../../utils/date-only';

import {
  CALL_FOR_APPLICATIONS_STATUSES,
  CALL_FOR_APPLICATIONS_TYPES,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
} from './call-for-applications';

export const CALL_FOR_APPLICATIONS_SORTABLE_COLUMNS = [
  'createdOn',
  'deadline',
  'publishedOn',
  'status',
  'type',
] as const;
export type CallForApplicationsSortableColumn = (typeof CALL_FOR_APPLICATIONS_SORTABLE_COLUMNS)[number];

type SortedCall = {
  /** the hour of creation from the history tells apart two calls created the same day */
  createdAt: Date;
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  status: CallForApplicationsStatus;
  type: CallForApplicationsType;
};

function sortValueOf(call: SortedCall, column: CallForApplicationsSortableColumn): number | null {
  switch (column) {
    case 'createdOn':
      return call.createdAt.getTime();
    case 'deadline':
      return call.deadline?.toDate().getTime() ?? null;
    case 'publishedOn':
      return call.publishedOn?.toDate().getTime() ?? null;
    case 'status':
      return CALL_FOR_APPLICATIONS_STATUSES.indexOf(call.status);
    case 'type':
      return CALL_FOR_APPLICATIONS_TYPES.indexOf(call.type);
  }
}

/**
 * without a column picked the latest created comes first so that a new call shows on top. With one a call without
 * value comes last whatever the direction and ties go to the latest created then to the id: the order stays the same
 * from one page to the next
 */
export function sortedCalls<Call extends SortedCall>(
  calls: readonly Call[],
  sorting: { sortBy: CallForApplicationsSortableColumn | undefined; sortDesc: boolean },
): Call[] {
  const sortBy = sorting.sortBy ?? 'createdOn';
  const direction = sorting.sortBy && !sorting.sortDesc ? 1 : -1;
  return calls.toSorted((a, b) => {
    const [first, second] = [sortValueOf(a, sortBy), sortValueOf(b, sortBy)];
    if (first === null || second === null) {
      if (first !== second) return first === null ? 1 : -1;
    } else if (first !== second) return (first - second) * direction;

    return b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
  });
}
