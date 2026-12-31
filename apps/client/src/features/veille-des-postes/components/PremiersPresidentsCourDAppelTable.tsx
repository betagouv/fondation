import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { useEditedPoste } from '../hooks/useEditedPoste';
import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { KNOWN_ALERTS, KNOWN_DEADLINES, KNOWN_STATUSES } from '../utils/known-values.utils';
import {
  NO_STATUS_AND_ALERT_COUNTS,
  type StatusAndAlertCounts,
  statusAndAlertFilters,
} from '../utils/status-and-alert-filters.utils';
import { VEILLE_DES_POSTES_ROW_CLASS } from '../utils/veille-des-postes-row.utils';
import { useRowRevealedOnReturn } from '@/shared/hooks/useRowRevealedOnReturn';
import {
  DataTable,
  DataTableCount,
  DataTableFilters,
  loadFailureOf,
  useDataTableSearch,
  useDataTableUrlState,
} from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import { formatDateOnly } from '@/utils/date-only.util';
import { knownValues } from '@/utils/known-values.utils';
import {
  type AlertDeadline,
  type PremierPresidentCourDAppel,
  type PremiersPresidentsCourDAppelSorting,
  type PosteAlert,
  type PosteStatus,
  PREMIERS_PRESIDENTS_COUR_D_APPEL_DEFAULT_SORTING,
  PREMIERS_PRESIDENTS_COUR_D_APPEL_PAGE_SIZE,
  usePremiersPresidentsCourDAppelQuery,
} from '@queries/veille-des-postes.queries';

import { JuridictionCandidaturesLink } from './JuridictionCandidaturesLink';
import { MagistratLink } from './MagistratLink';
import { PosteCommentPreview } from './PosteCommentPreview';
import { PosteStatusCell } from './PosteStatusCell';
import { type EditedPoste, VacancePosteSidePanel } from './VacancePosteSidePanel';

const SORTABLE_COLUMNS = new Set<string>([
  'installationDate',
  'juridiction',
  'name',
  'status',
] satisfies PremiersPresidentsCourDAppelSorting[number]['id'][]);

const COLUMNS_BESIDE_SIDE_PANEL = { candidatures: false, installationDate: false, status: false };

const h = createColumnHelper<PremierPresidentCourDAppel>();

/** a juridiction is listed once whoever heads it */
function rowIdOf(premierPresident: PremierPresidentCourDAppel): string {
  return premierPresident.juridiction.id;
}

function editedPosteOf(row: PremierPresidentCourDAppel): EditedPoste {
  return {
    alerts: row.alerts,
    commented: { juridictionId: row.juridiction.id },
    id: rowIdOf(row),
    installationDate: row.installationDate,
    juridictionLabel: row.juridiction.label,
    magistrat: row.magistrat,
    status: row.status,
  };
}

function usePremiersPresidentsCourDAppelColumns(props: {
  onPosteOpened: (row: PremierPresidentCourDAppel) => void;
  /** a link of a row leaves the page: the row comes back into view on return */
  onRowLinkClick: (event: MouseEvent, rowId: string) => void;
  statusAndAlertCounts: StatusAndAlertCounts;
}) {
  const { formatMessage } = useIntl();
  const { onPosteOpened, onRowLinkClick, statusAndAlertCounts } = props;
  const { paths } = useVeilleDesPostesSpace();

  return useMemo(
    () => [
      h.accessor('juridiction.label', {
        cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
        header: formatMessage({ defaultMessage: 'Ressort' }),
        id: 'juridiction',
        size: 280,
        sortDescFirst: false,
      }),
      h.accessor('magistrat', {
        cell: ({ getValue, row }) => {
          const magistrat = getValue();
          if (!magistrat) {
            return row.original.commentPreview === null ? (
              '-'
            ) : (
              <PosteCommentPreview
                commentPreview={row.original.commentPreview}
                onOpen={() => onPosteOpened(row.original)}
                openLabel={formatMessage(
                  { defaultMessage: 'Lire le commentaire de la juridiction {juridiction}' },
                  { juridiction: row.original.juridiction.label },
                )}
              />
            );
          }
          return (
            <MagistratLink
              commentPreview={row.original.commentPreview}
              isVacant={row.original.status.id === 'VACANT'}
              juridictionLabel={row.original.juridiction.label}
              magistrat={magistrat}
              onClick={onRowLinkClick}
              onCommentOpened={() => onPosteOpened(row.original)}
              rowId={rowIdOf(row.original)}
            />
          );
        },
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'name',
        size: 280,
        sortDescFirst: false,
      }),
      h.accessor('installationDate', {
        cell: ({ getValue }) => {
          const installationDate = getValue();
          return installationDate ? formatDateOnly(installationDate) : '-';
        },
        header: formatMessage({ defaultMessage: "Date d'installation" }),
        id: 'installationDate',
        size: 180,
        sortDescFirst: false,
      }),
      h.accessor('status', {
        cell: ({ getValue, row }) => (
          <PosteStatusCell
            alerts={row.original.alerts}
            editLabel={
              row.original.magistrat
                ? formatMessage({ defaultMessage: 'Modifier le statut' })
                : formatMessage({ defaultMessage: 'Commenter le poste' })
            }
            onOpen={() => onPosteOpened(row.original)}
            status={getValue()}
          />
        ),
        header: formatMessage({ defaultMessage: 'Alerte / statut' }),
        id: 'status',
        meta: { filters: statusAndAlertFilters(formatMessage, statusAndAlertCounts) },
        size: 240,
        sortDescFirst: false,
      }),
      h.accessor('candidatureCount', {
        cell: ({ getValue, row }) => (
          <JuridictionCandidaturesLink
            candidatureCount={getValue()}
            juridiction={row.original.juridiction}
            onClick={onRowLinkClick}
            rowId={rowIdOf(row.original)}
            vivierPath={paths.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER}
          />
        ),
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Candidatures' }),
        id: 'candidatures',
        size: 160,
      }),
    ],
    [formatMessage, onPosteOpened, onRowLinkClick, paths, statusAndAlertCounts],
  );
}

export function PremiersPresidentsCourDAppelTable(props: {
  filtersSlot: HTMLDivElement | null;
  onSidePanelToggle: (open: boolean) => void;
  titleSlot: HTMLSpanElement | null;
}) {
  const { formatMessage } = useIntl();
  // rounded to a page, so that scrolling within a page renders nothing new
  const [seenRows, setSeenRows] = useState(0);
  const onSeenRowsChange = useCallback(
    (rows: number) =>
      setSeenRows(
        Math.ceil(rows / PREMIERS_PRESIDENTS_COUR_D_APPEL_PAGE_SIZE) *
          PREMIERS_PRESIDENTS_COUR_D_APPEL_PAGE_SIZE,
      ),
    [],
  );
  const { remember, revealedRowId } = useRowRevealedOnReturn();

  const { onColumnFiltersChange, onSortingChange, setTableState, tableState } = useDataTableUrlState({
    columnFilters: [] as (
      | { id: 'alert'; value: PosteAlert[] }
      | { id: 'deadline'; value: AlertDeadline[] }
      | { id: 'status'; value: PosteStatus[] }
    )[],
    globalFilter: '',
    sorting: PREMIERS_PRESIDENTS_COUR_D_APPEL_DEFAULT_SORTING,
  });

  // a saved link can carry a sort the API no longer accepts
  const [sort] = tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id)
      ? tableState.sorting
      : PREMIERS_PRESIDENTS_COUR_D_APPEL_DEFAULT_SORTING;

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
  } = usePremiersPresidentsCourDAppelQuery({
    alerts: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'alert')?.value,
      KNOWN_ALERTS,
    ),
    deadlines: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'deadline')?.value,
      KNOWN_DEADLINES,
    ),
    search: tableState.globalFilter,
    sorting,
    statuses: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'status')?.value,
      KNOWN_STATUSES,
    ),
  });

  const search = useDataTableSearch(tableState.globalFilter, (globalFilter) =>
    setTableState((state) => ({ ...state, globalFilter })),
  );

  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const statusAndAlertCounts = useMemo(
    () =>
      data
        ? { alerts: data.alerts, deadlines: data.deadlines, statuses: data.statuses }
        : NO_STATUS_AND_ALERT_COUNTS,
    [data],
  );
  const items = useMemo(() => data?.items ?? [], [data]);
  const editing = useEditedPoste(items, editedPosteOf, props.onSidePanelToggle, {
    isFetching,
    onEndReached: fetchMore,
    totalCount: data?.totalCount ?? 0,
  });
  // the row of the side panel or the one left for a magistrat's page
  const highlightedRowId = editing.edited?.id ?? revealedRowId;
  const table = useReactTable({
    columns: usePremiersPresidentsCourDAppelColumns({
      onPosteOpened: editing.open,
      onRowLinkClick: remember,
      statusAndAlertCounts,
    }),
    data: items,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: rowIdOf,
    manualFiltering: true,
    manualSorting: true,
    onColumnFiltersChange,
    onSortingChange,
    state: {
      columnFilters: tableState.columnFilters,
      columnVisibility: editing.edited ? COLUMNS_BESIDE_SIDE_PANEL : {},
      globalFilter: tableState.globalFilter,
      sorting,
    },
  });

  return (
    <>
      {props.titleSlot &&
        data &&
        createPortal(<DataTableCount loaded={seenRows} total={data.totalCount} />, props.titleSlot)}
      {props.filtersSlot &&
        createPortal(
          <div className="flex items-center justify-between gap-4">
            <DataTableFilters table={table} />
            <SearchInput
              className="w-96"
              onChange={search.onChange}
              onClear={search.clear}
              placeholder={formatMessage({ defaultMessage: 'Rechercher un ressort ou un magistrat' })}
              value={search.value}
            />
          </div>,
          props.filtersSlot,
        )}
      <div
        className={clsx('w-full transition-[width] duration-300 ease-out', editing.edited && 'md:w-[52%]')}
      >
        <DataTable
          ariaLabel={formatMessage({
            defaultMessage: "Premiers présidents de cour d'appel et président du tribunal supérieur d'appel",
          })}
          emptyLabel={
            tableState.globalFilter || tableState.columnFilters.length
              ? formatMessage({ defaultMessage: 'Aucune juridiction ne correspond aux filtres fournis' })
              : formatMessage({ defaultMessage: 'Aucune juridiction' })
          }
          fluid
          isLoading={!isError && isLoading}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          onSeenRowsChange={onSeenRowsChange}
          revealedRowId={highlightedRowId}
          rowTint={(row) =>
            clsx(
              VEILLE_DES_POSTES_ROW_CLASS,
              row.id === highlightedRowId && 'bg-(--background-alt-blue-france)',
            )
          }
          scrollsWithPage
          table={table}
        />
      </div>
      <VacancePosteSidePanel
        edited={editing.edited}
        isLeaveBlocked={editing.isLeaveBlocked}
        onClose={editing.close}
        onLeaveBlockedChange={editing.setLeaveBlocked}
        onNext={editing.next}
        onPrevious={editing.previous}
      />
    </>
  );
}
