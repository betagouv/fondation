import { useMemo } from 'react';

import { useDataTableUrlState } from '@/shared/ui/data-table';
import { knownValues } from '@/utils/known-values.utils';
import {
  COURT_POOL_DEFAULT_SORTING,
  type CourtPoolFilters,
  type CourtPoolSorting,
  type PoolMagistratStatus,
} from '@queries/veille-des-postes.queries';

const KNOWN_MAGISTRAT_STATUSES: Record<PoolMagistratStatus, true> = { UNVERIFIED: true, VERIFIED: true };
const SORTABLE_COLUMNS = new Set<string>([
  'magistrat',
  'submittedOn',
] satisfies CourtPoolSorting[number]['id'][]);

/** the page and its table read the same filters from the address, so they ask the same pool */
export function useCourtPoolFilters() {
  const urlState = useDataTableUrlState({
    columnFilters: [] as { id: 'magistratStatus'; value: PoolMagistratStatus[] }[],
    globalFilter: '',
    sorting: COURT_POOL_DEFAULT_SORTING,
  });
  const { columnFilters, globalFilter } = urlState.tableState;
  // a saved link can carry a sort the API does not accept
  const [sort] = urlState.tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id) ? urlState.tableState.sorting : COURT_POOL_DEFAULT_SORTING;

  const filters = useMemo<CourtPoolFilters>(
    () => ({
      magistratStatuses: knownValues(
        columnFilters.find((filter) => filter.id === 'magistratStatus')?.value,
        KNOWN_MAGISTRAT_STATUSES,
      ),
      search: globalFilter,
      sorting,
    }),
    [columnFilters, globalFilter, sorting],
  );

  return { ...urlState, filters };
}
