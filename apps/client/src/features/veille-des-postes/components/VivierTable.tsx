import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { useVivierFilters } from '../hooks/useVivierFilters';
import {
  ApplicationAppel,
  ApplicationMagistratCell,
  ApplicationSubmittedOnCell,
} from '@/features/appels-a-candidatures/components/ApplicationCells';
import {
  ApplicationSidePanel,
  OpenApplicationButton,
  useFocusOpenButtonOnClose,
} from '@/features/appels-a-candidatures/components/ApplicationSidePanel';
import { MagistratGradeAndPosition } from '@/features/magistrats/components/MagistratGradeAndPosition';
import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { DataTable, DataTableFilters, loadFailureOf, useDataTableSearch } from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import { useVivierQuery, type VivierItem, type VivierPost } from '@queries/veille-des-postes.queries';

type VivierFacets = {
  magistratStatuses: { count: number; magistratStatus: VivierItem['magistratStatus'] }[];
};

const NO_FACETS: VivierFacets = { magistratStatuses: [] };

const h = createColumnHelper<VivierItem>();
const idOf = (application: VivierItem) => application.id;

const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = { actions: false, appel: false, currentPosition: false };

function CurrentPositionCell(props: { magistrat: VivierItem['magistrat'] }) {
  if (!props.magistrat.currentPosition && !props.magistrat.grade) return '-';

  return <MagistratGradeAndPosition {...props.magistrat} />;
}

/** @warning onOpen must stay stable: the columns are built again when it changes */
function useVivierColumns(onOpen: (application: VivierItem) => void, facets: VivierFacets) {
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
        size: 260,
      }),
      h.accessor('magistrat.currentPosition', {
        cell: ({ row }) => <CurrentPositionCell magistrat={row.original.magistrat} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Poste actuel' }),
        id: 'currentPosition',
        size: 280,
      }),
      h.accessor('submittedOn', {
        cell: ({ row }) => <ApplicationSubmittedOnCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Date de candidature' }),
        id: 'submittedOn',
        minSize: 190,
        size: 190,
      }),
      h.accessor('appel', {
        cell: ({ getValue }) => <ApplicationAppel appel={getValue()} small />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Appel à candidatures' }),
        id: 'appel',
        size: 260,
      }),
      ...(opensApplications
        ? [
            h.display({
              cell: ({ row }) => (
                <OpenApplicationButton
                  appel={row.original.appel}
                  applicationId={row.original.id}
                  magistratName={row.original.magistrat.name}
                  onClick={() => onOpen(row.original)}
                />
              ),
              header: formatMessage({ defaultMessage: 'Actions' }),
              id: 'actions',
              minSize: 210,
              size: 210,
            }),
          ]
        : []),
    ];
  }, [facets, formatMessage, onOpen, opensApplications]);
}

export function VivierTable(props: {
  filtersSlot: HTMLDivElement | null;
  post: VivierPost;
  postLabel: string;
}) {
  const { formatMessage } = useIntl();
  const [opened, setOpened] = useState<VivierItem | null>(null);
  const { filters, onColumnFiltersChange, onSortingChange, setTableState, tableState } = useVivierFilters();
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
  } = useVivierQuery({ post: props.post, ...filters });
  const search = useDataTableSearch(tableState.globalFilter, (globalFilter) =>
    setTableState((state) => ({ ...state, globalFilter })),
  );
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const facets = useMemo(() => (data ? { magistratStatuses: data.magistratStatuses } : NO_FACETS), [data]);
  // the filters only offer what the vivier holds: an empty vivier leaves nothing to choose
  const isVivierEmpty = data?.applicationCount === 0;
  const items = useMemo(() => data?.items ?? [], [data]);
  const table = useReactTable({
    columns: useVivierColumns(setOpened, facets),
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
        !isVivierEmpty &&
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
            !isVivierEmpty && (tableState.globalFilter || tableState.columnFilters.length)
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
        appelId={opened?.appel.id ?? ''}
        applicationId={opened?.id ?? null}
        navigation={{ onNext: navigation.next, onPrevious: navigation.previous }}
        onClose={() => setOpened(null)}
        withAppel
      />
    </>
  );
}
