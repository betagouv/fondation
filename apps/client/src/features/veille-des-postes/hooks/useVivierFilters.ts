import { useMemo } from 'react';

import { useDataTableUrlState } from '@/shared/ui/data-table';
import { knownValues } from '@/utils/known-values.utils';
import {
  VIVIER_DEFAULT_SORTING,
  type VivierFilters,
  type VivierMagistratStatus,
  type VivierSorting,
} from '@queries/veille-des-postes.queries';

const KNOWN_MAGISTRAT_STATUSES: Record<VivierMagistratStatus, true> = { UNVERIFIED: true, VERIFIED: true };
const SORTABLE_COLUMNS = new Set<string>([
  'magistrat',
  'submittedOn',
] satisfies VivierSorting[number]['id'][]);

/** the page and its table read the same filters from the address, so they ask the same vivier */
export function useVivierFilters() {
  const urlState = useDataTableUrlState({
    columnFilters: [] as { id: 'magistratStatus'; value: VivierMagistratStatus[] }[],
    globalFilter: '',
    sorting: VIVIER_DEFAULT_SORTING,
  });
  const { columnFilters, globalFilter } = urlState.tableState;
  // a saved link can carry a sort the API does not accept
  const [sort] = urlState.tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id) ? urlState.tableState.sorting : VIVIER_DEFAULT_SORTING;

  const filters = useMemo<VivierFilters>(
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
