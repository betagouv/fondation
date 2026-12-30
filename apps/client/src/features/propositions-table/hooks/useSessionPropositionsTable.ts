import {
  getCoreRowModel,
  useReactTable,
  type OnChangeFn,
  type Row,
  type RowSelectionState,
  type TableOptions,
  type VisibilityState,
} from '@tanstack/react-table';
import { useCallback, useMemo } from 'react';

import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { useDataTableSearch, useDataTableUrlState } from '@/shared/ui/data-table';
import {
  useInfiniteSessionPropositionsQuery,
  type SessionProposition,
  type SessionPropositionsFilters,
} from '@queries/nomination-sessions.queries';

export type SessionPropositionsTableState = ReturnType<typeof useSessionPropositionsTable>;

export function useSessionPropositionsTable(options: {
  canSelectRow?: (row: Row<SessionProposition>) => boolean;
  columns: TableOptions<SessionProposition>['columns'];
  columnVisibility?: VisibilityState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  restrictTo?: SessionPropositionsFilters;
  rowSelection?: RowSelectionState;
  sessionId: string;
}) {
  const { onColumnFiltersChange, onSortingChange, setTableState, tableState } = useDataTableUrlState({
    globalFilter: '',
    sorting: [] as
      | []
      | [{ desc: boolean; id: 'name' | 'propositionNumber' | 'targetedGrade' | 'targetedPoste' }],
    columnFilters: [] as { id: 'priorities' | 'rapporteurs' | 'outcomes'; value: string[] }[],
  });

  const { data, fetchNextPage, hasNextPage, isFetching, isFetchingNextPage, isLoading } =
    useInfiniteSessionPropositionsQuery({
      filters: {
        outcomes: tableState.columnFilters.find(({ id }) => id === 'outcomes')
          ?.value as (PropositionOutcomeEnum | null)[],
        priorities: tableState.columnFilters.find(({ id }) => id === 'priorities')?.value as PrioriteEnum[],
        rapporteurIds: tableState.columnFilters.find(({ id }) => id === 'rapporteurs')?.value as string[],
        search: tableState.globalFilter,
        ...options.restrictTo,
      },
      sessionId: options.sessionId,
      sorting: tableState.sorting,
    });

  const fetchNextPropositionsPage = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const search = useDataTableSearch(tableState.globalFilter ?? '', (globalFilter) =>
    setTableState((state) => ({ ...state, globalFilter })),
  );

  const propositions = useMemo(() => data?.items ?? [], [data]);

  const table = useReactTable({
    columns: options.columns,
    data: propositions,
    enableRowSelection: options.canSelectRow ?? !!options.onRowSelectionChange,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualFiltering: true,
    manualSorting: true,
    onColumnFiltersChange,
    onRowSelectionChange: options.onRowSelectionChange,
    onSortingChange,
    state: {
      columnFilters: tableState.columnFilters,
      columnVisibility: options.columnVisibility,
      globalFilter: tableState.globalFilter,
      rowSelection: options.rowSelection ?? {},
      sorting: tableState.sorting,
    },
  });

  return {
    clearSearch: search.clear,
    fetchNextPage: fetchNextPropositionsPage,
    isFetching,
    isFiltered: !!tableState.globalFilter || tableState.columnFilters.some(({ value }) => value.length),
    isLoading,
    onSearchChange: search.onChange,
    propositions,
    search: search.value,
    table,
    totalCount: data?.totalCount ?? 0,
  };
}
