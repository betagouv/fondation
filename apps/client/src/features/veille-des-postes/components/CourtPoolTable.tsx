import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { useCourtPoolFilters } from '../hooks/useCourtPoolFilters';
import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import {
  ApplicationCall,
  ApplicationMagistratCell,
  ApplicationSubmittedOnCell,
} from '@/features/calls-for-applications/components/ApplicationCells';
import {
  ApplicationSidePanel,
  OpenApplicationButton,
  useFocusOpenButtonOnClose,
} from '@/features/calls-for-applications/components/ApplicationSidePanel';
import { MagistratGradeAndPosition } from '@/features/magistrats/components/MagistratGradeAndPosition';
import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { DataTable, DataTableFilters, loadFailureOf, useDataTableSearch } from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import { type PoolApplication, type PoolPost, useCourtPoolQuery } from '@queries/veille-des-postes.queries';

type PoolFacets = {
  magistratStatuses: { count: number; magistratStatus: PoolApplication['magistratStatus'] }[];
};

const NO_FACETS: PoolFacets = { magistratStatuses: [] };

const h = createColumnHelper<PoolApplication>();
const idOf = (application: PoolApplication) => application.id;

const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = { actions: false, call: false, currentPosition: false };

function CurrentPositionCell(props: { magistrat: PoolApplication['magistrat'] }) {
  if (!props.magistrat.currentPosition && !props.magistrat.grade) return '-';

  return (
    <span className="flex flex-col gap-1">
      <MagistratGradeAndPosition {...props.magistrat} />
      {props.magistrat.currentPosition?.jurisdiction.label && (
        <span className="text-xs leading-4.5 text-(--text-mention-grey)">
          {props.magistrat.currentPosition.jurisdiction.id}
        </span>
      )}
    </span>
  );
}

/** @warning onOpen must stay stable: the columns are built again when it changes */
function useCourtPoolColumns(onOpen: (application: PoolApplication) => void, facets: PoolFacets) {
  const { formatMessage } = useIntl();
  const { opensApplications } = useVeilleDesPostesSpace();

  return useMemo(() => {
    const counted = (label: string, count: number) =>
      formatMessage({ defaultMessage: '{label} ({count})' }, { count, label });

    return [
      h.accessor('magistrat.lolfiId', {
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Identifiant' }),
        id: 'lolfiId',
        size: 120,
      }),
      h.accessor('magistrat.name', {
        cell: ({ row }) => <ApplicationMagistratCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'magistrat',
        meta: {
          filters: {
            filterId: 'magistratStatus',
            label: formatMessage({ defaultMessage: 'Statut du magistrat' }),
            type: 'enum',
            values: facets.magistratStatuses.map(({ count, magistratStatus }) => ({
              id: magistratStatus.id,
              label: counted(magistratStatus.label, count),
            })),
          },
        },
        size: 320,
      }),
      h.accessor('magistrat.currentPosition', {
        cell: ({ row }) => <CurrentPositionCell magistrat={row.original.magistrat} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Poste actuel' }),
        id: 'currentPosition',
        size: 240,
      }),
      h.accessor('submittedOn', {
        cell: ({ row }) => <ApplicationSubmittedOnCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Date de candidature' }),
        id: 'submittedOn',
        minSize: 190,
        size: 190,
      }),
      h.accessor('call', {
        cell: ({ getValue }) => <ApplicationCall call={getValue()} small />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Appel à candidatures' }),
        id: 'call',
        size: 260,
      }),
      ...(opensApplications
        ? [
            h.display({
              cell: ({ row }) => (
                <OpenApplicationButton
                  applicationId={row.original.id}
                  call={row.original.call}
                  magistratName={row.original.magistrat.name}
                  onClick={() => onOpen(row.original)}
                />
              ),
              header: formatMessage({ defaultMessage: 'Actions' }),
              id: 'actions',
              minSize: 190,
              size: 190,
            }),
          ]
        : []),
    ];
  }, [facets, formatMessage, onOpen, opensApplications]);
}

export function CourtPoolTable(props: {
  filtersSlot: HTMLDivElement | null;
  post: PoolPost;
  postLabel: string;
}) {
  const { formatMessage } = useIntl();
  const [opened, setOpened] = useState<PoolApplication | null>(null);
  const { filters, onColumnFiltersChange, onSortingChange, setTableState, tableState } =
    useCourtPoolFilters();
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
  } = useCourtPoolQuery({ post: props.post, ...filters });
  const search = useDataTableSearch(tableState.globalFilter, (globalFilter) =>
    setTableState((state) => ({ ...state, globalFilter })),
  );
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const facets = useMemo(() => (data ? { magistratStatuses: data.magistratStatuses } : NO_FACETS), [data]);
  // the filters only offer what the pool holds: an empty pool leaves nothing to choose
  const isPoolEmpty = data?.applicationCount === 0;
  const items = useMemo(() => data?.items ?? [], [data]);
  const table = useReactTable({
    columns: useCourtPoolColumns(setOpened, facets),
    data: items,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (application) => application.id,
    manualFiltering: true,
    manualSorting: true,
    onColumnFiltersChange,
    onSortingChange,
    state: {
      columnFilters: tableState.columnFilters,
      columnVisibility: opened ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL : {},
      globalFilter: tableState.globalFilter,
      sorting: filters.sorting,
    },
  });

  useFocusOpenButtonOnClose(opened?.id ?? null);
  const navigation = useRowNavigation({
    activeId: opened?.id ?? null,
    idOf,
    loaded: { isFetching, onEndReached: fetchMore, totalCount: data?.totalCount ?? 0 },
    onMove: setOpened,
    rows: items,
  });

  return (
    <>
      {props.filtersSlot &&
        !isPoolEmpty &&
        createPortal(
          <div className="flex items-center justify-between gap-4">
            <DataTableFilters table={table} />
            <SearchInput
              className="w-96"
              onChange={search.onChange}
              onClear={search.clear}
              placeholder={formatMessage({ defaultMessage: 'Rechercher un magistrat' })}
              value={search.value}
            />
          </div>,
          props.filtersSlot,
        )}
      <div className={clsx('w-full transition-[width] duration-300 ease-out', opened && 'md:w-[52%]')}>
        <DataTable
          ariaLabel={formatMessage(
            { defaultMessage: 'Candidatures en cours - {post}' },
            { post: props.postLabel },
          )}
          emptyLabel={
            !isPoolEmpty && (tableState.globalFilter || tableState.columnFilters.length)
              ? formatMessage({ defaultMessage: 'Aucune candidature ne correspond aux filtres fournis' })
              : formatMessage({ defaultMessage: 'Aucune candidature en cours pour ce poste' })
          }
          fluid
          isLoading={!isError && isLoading}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          revealedRowId={opened?.id}
          rowTint={(row) => (row.id === opened?.id ? 'bg-(--background-alt-blue-france)' : undefined)}
          scrollsWithPage
          table={table}
        />
      </div>
      <ApplicationSidePanel
        applicationId={opened?.id ?? null}
        callId={opened?.call.id ?? ''}
        navigation={{ onNext: navigation.next, onPrevious: navigation.previous }}
        onClose={() => setOpened(null)}
        withCall
      />
    </>
  );
}
