import {
  type ColumnFiltersState,
  createColumnHelper,
  getCoreRowModel,
  type RowSelectionState,
  type Updater,
  useReactTable,
} from '@tanstack/react-table';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FormattedMessage, useIntl } from 'react-intl';

import { ObservationFollowUpCommentProvider } from '@/features/observations/context/ObservationFollowUpCommentDialogProvider';
import {
  ObservationFollowUpEnum,
  ObservationFollowUpEnumMessages,
} from '@/shared/enums/observation-follow-up.enum';
import {
  DataTable,
  DataTableFilters,
  loadFailureOf,
  rowCell,
  type TableMetaFilterEnum,
  useDataTableSearch,
  useDataTableUrlState,
  useSelectionColumn,
} from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import { TotalBadge } from '@/shared/ui/total-badge';
import { formatDateOnly } from '@/utils/date-only.util';
import {
  type SessionObservation,
  type SessionObservationsSortBy,
  useInfiniteSessionObservationsQuery,
} from '@queries/observations.queries';

import { FollowUpCell, ObservantCell, ObservedCell, TargetedCell } from './ObservationCells';
import { SessionObservationsBulkFollowUp } from './SessionObservationsBulkFollowUp';

const h = createColumnHelper<SessionObservation>();

export function SessionObservationsTable(props: {
  filtersSlot: Element | null;
  /** replaces the session summary while observations are selected */
  headerSlot: Element | null;
  onSelectingChange: (isSelecting: boolean) => void;
  sessionId: string;
  toolbarSlot: Element | null;
}) {
  const intl = useIntl();
  const { onColumnFiltersChange, onSortingChange, setTableState, tableState } = useDataTableUrlState({
    columnFilters: [] as { id: 'followUps'; value: string[] }[],
    globalFilter: '',
    // the most recent blocs come first, as the API does without a sort
    sorting: [{ desc: true, id: 'dateReception' }] as [{ desc: boolean; id: SessionObservationsSortBy }],
  });

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    refetch,
  } = useInfiniteSessionObservationsQuery({
    filters: {
      followUps: tableState.columnFilters.find(({ id }) => id === 'followUps')?.value ?? [],
      search: tableState.globalFilter ?? '',
      // the URL may carry any column: only the observed magistrat replaces the reception date
      sortBy: tableState.sorting[0]?.id === 'observedMagistrat' ? 'observedMagistrat' : 'dateReception',
      sortDesc: tableState.sorting[0]?.desc ?? true,
    },
    sessionId: props.sessionId,
  });

  // the selection holds only rows the current filters show: changing them empties it
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const clearSelection = useCallback(() => setRowSelection({}), []);
  const search = useDataTableSearch(tableState.globalFilter ?? '', (globalFilter) => {
    clearSelection();
    setTableState((state) => ({ ...state, globalFilter }));
  });
  const changeColumnFilters = useCallback(
    (updater: Updater<ColumnFiltersState>) => {
      clearSelection();
      onColumnFiltersChange(updater);
    },
    [clearSelection, onColumnFiltersChange],
  );

  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const columns = useMemo(() => {
    const followUps: TableMetaFilterEnum = {
      emptyValue: { id: 'null', label: intl.formatMessage({ defaultMessage: 'Aucune' }) },
      filterId: 'followUps',
      label: intl.formatMessage({ defaultMessage: 'Suite(s)' }),
      type: 'enum',
      values: Object.values(ObservationFollowUpEnum).map((followUp) => ({
        id: followUp,
        label: intl.formatMessage(ObservationFollowUpEnumMessages[followUp]),
      })),
    };

    return [
      h.display({
        cell: observantCell(props.sessionId),
        header: intl.formatMessage({ defaultMessage: 'Magistrat observant' }),
        id: 'observant',
        size: 240,
      }),
      h.accessor('dateReception', {
        cell: dateReceptionCell,
        enableSorting: true,
        header: intl.formatMessage({ defaultMessage: 'Date de réception' }),
        id: 'dateReception',
        meta: { wrapHeader: true },
        // the header on two lines, its sort icon and its padding
        minSize: 120,
        sortDescFirst: true,
      }),
      h.display({
        cell: propositionNumberCell,
        header: intl.formatMessage({ defaultMessage: 'N°' }),
        id: 'propositionNumber',
        size: 50,
      }),
      h.accessor(({ proposition }) => proposition.magistrat.name, {
        cell: observedCell,
        enableSorting: true,
        header: intl.formatMessage({ defaultMessage: 'Magistrat observé' }),
        id: 'observedMagistrat',
        size: 240,
        sortDescFirst: false,
      }),
      h.display({
        cell: targetedCell,
        header: intl.formatMessage({ defaultMessage: 'Poste cible' }),
        id: 'targeted',
        size: 240,
      }),
      h.display({
        cell: followUpCell,
        header: intl.formatMessage({ defaultMessage: 'Suite' }),
        id: 'followUps',
        meta: { filters: followUps },
        // the longest tag and its padding on one line
        minSize: 150,
        size: 150,
      }),
    ];
  }, [intl, props.sessionId]);

  const observations = useMemo(() => data?.items ?? [], [data]);
  const canSelect = observations.some(({ canFollowUp }) => canFollowUp);
  const selectionColumn = useSelectionColumn<SessionObservation>();
  const table = useReactTable({
    columns: canSelect ? [selectionColumn, ...columns] : columns,
    data: observations,
    enableRowSelection: (row) => row.original.canFollowUp,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualFiltering: true,
    manualSorting: true,
    onColumnFiltersChange: changeColumnFilters,
    onRowSelectionChange: setRowSelection,
    onSortingChange,
    state: {
      columnFilters: tableState.columnFilters,
      globalFilter: tableState.globalFilter,
      rowSelection,
      sorting: tableState.sorting,
    },
  });

  // a row that can no longer be followed up leaves the selection, or a retry would fail on it again
  useEffect(() => {
    setRowSelection((selection) => {
      const locked = observations.filter(({ canFollowUp, id }) => selection[id] && !canFollowUp);
      if (!locked.length) return selection;

      const next = { ...selection };
      for (const { id } of locked) delete next[id];

      return next;
    });
  }, [observations]);

  // the bar the focus was in leaves the page: the focus goes back to the table
  const tableRef = useRef<HTMLDivElement>(null);
  const closeSelection = useCallback(() => {
    clearSelection();
    tableRef.current?.querySelector<HTMLElement>('[role="columnheader"] input[type="checkbox"]')?.focus();
  }, [clearSelection]);

  // « Tout sélectionner » checks the loaded rows only, never those still to scroll to
  const selected = useMemo(
    () => observations.filter(({ id }) => rowSelection[id]),
    [observations, rowSelection],
  );
  const isSelecting = selected.length > 0;
  const latestOnSelectingChange = useRef(props.onSelectingChange);
  useEffect(() => {
    latestOnSelectingChange.current = props.onSelectingChange;
  });
  useEffect(() => latestOnSelectingChange.current(isSelecting), [isSelecting]);
  useEffect(() => () => latestOnSelectingChange.current(false), []);

  const filtersBar = (
    <div className="flex items-center justify-between gap-4">
      <DataTableFilters table={table} />
      <SearchInput
        className="w-72"
        onChange={search.onChange}
        onClear={search.clear}
        placeholder={intl.formatMessage({ defaultMessage: 'Rechercher un observant' })}
        value={search.value}
      />
    </div>
  );

  const toolbar = (
    <div className="flex min-h-10 items-center">
      <TotalBadge value={data?.totalCount ?? 0}>
        <FormattedMessage defaultMessage="Total" />
      </TotalBadge>
    </div>
  );

  return (
    <ObservationFollowUpCommentProvider>
      <div className="flex flex-col gap-y-4" ref={tableRef}>
        {props.filtersSlot ? createPortal(filtersBar, props.filtersSlot) : filtersBar}
        {props.toolbarSlot ? createPortal(toolbar, props.toolbarSlot) : toolbar}
        {isSelecting &&
          props.headerSlot &&
          createPortal(
            <SessionObservationsBulkFollowUp
              onClose={closeSelection}
              selected={selected}
              sessionId={props.sessionId}
              totalCount={data?.totalCount ?? 0}
            />,
            props.headerSlot,
          )}
        <DataTable
          ariaLabel={intl.formatMessage({ defaultMessage: 'Observations de la session' })}
          emptyLabel={
            tableState.globalFilter || tableState.columnFilters.length > 0
              ? intl.formatMessage({
                  defaultMessage: 'Aucune observation ne correspond aux valeurs filtrées',
                })
              : intl.formatMessage({ defaultMessage: 'Aucune observation dans cette session' })
          }
          fluid
          isLoading={isLoading}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          scrollsWithPage
          table={table}
        />
      </div>
    </ObservationFollowUpCommentProvider>
  );
}

const observantCell = (sessionId: string) =>
  rowCell<SessionObservation>((observation) => (
    <ObservantCell observation={observation} sessionId={sessionId} />
  ));

const dateReceptionCell = rowCell<SessionObservation>(({ dateReception }) => formatDateOnly(dateReception));

const propositionNumberCell = rowCell<SessionObservation>(({ proposition }) => proposition.number ?? '-');

const observedCell = rowCell<SessionObservation>((observation) => <ObservedCell observation={observation} />);

const targetedCell = rowCell<SessionObservation>((observation) => <TargetedCell observation={observation} />);

const followUpCell = rowCell<SessionObservation>((observation) => <FollowUpCell observation={observation} />);
