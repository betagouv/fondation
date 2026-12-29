import type { DateOnly } from '../../../utils/date-only';

import {
  APPEL_A_CANDIDATURES_STATUSES,
  APPEL_A_CANDIDATURES_TYPES,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
} from './appel-a-candidatures';

export const APPEL_A_CANDIDATURES_SORTABLE_COLUMNS = [
  'createdOn',
  'deadline',
  'publishedOn',
  'status',
  'type',
] as const;
export type AppelACandidaturesSortableColumn = (typeof APPEL_A_CANDIDATURES_SORTABLE_COLUMNS)[number];

type SortedAppel = {
  /** the hour of creation from the history tells apart two appels created the same day */
  createdAt: Date;
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  status: AppelACandidaturesStatus;
  type: AppelACandidaturesType;
};

function sortValueOf(appel: SortedAppel, column: AppelACandidaturesSortableColumn): number | null {
  switch (column) {
    case 'createdOn':
      return appel.createdAt.getTime();
    case 'deadline':
      return appel.deadline?.toDate().getTime() ?? null;
    case 'publishedOn':
      return appel.publishedOn?.toDate().getTime() ?? null;
    case 'status':
      return APPEL_A_CANDIDATURES_STATUSES.indexOf(appel.status);
    case 'type':
      return APPEL_A_CANDIDATURES_TYPES.indexOf(appel.type);
  }
}

/**
 * without a column picked the latest created comes first so that a new appel shows on top. With one an appel without
 * value comes last whatever the direction and ties go to the latest created then to the id: the order stays the same
 * from one page to the next
 */
export function sortedAppels<Appel extends SortedAppel>(
  appels: readonly Appel[],
  sorting: { sortBy: AppelACandidaturesSortableColumn | undefined; sortDesc: boolean },
): Appel[] {
  const sortBy = sorting.sortBy ?? 'createdOn';
  const direction = sorting.sortBy && !sorting.sortDesc ? 1 : -1;
  return appels.toSorted((a, b) => {
    const [first, second] = [sortValueOf(a, sortBy), sortValueOf(b, sortBy)];
    if (first === null || second === null) {
      if (first !== second) return first === null ? 1 : -1;
    } else if (first !== second) return (first - second) * direction;

    return b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
  });
}
