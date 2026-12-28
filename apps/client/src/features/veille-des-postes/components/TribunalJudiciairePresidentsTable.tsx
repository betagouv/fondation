import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { useEditedPosition } from '../hooks/useEditedPosition';
import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { KNOWN_ALERTS, KNOWN_DEADLINES, KNOWN_STATUSES } from '../utils/known-values.utils';
import { rowsInsideRessortGroups } from '../utils/ressort-groups.utils';
import {
  NO_STATUS_AND_ALERT_COUNTS,
  type StatusAndAlertCounts,
  statusAndAlertFilters,
} from '../utils/status-and-alert-filters.utils';
import { VEILLE_ROW_CLASS } from '../utils/veille-row.utils';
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
import { knownValues, stringValues } from '@/utils/known-values.utils';
import {
  type AlertDeadline,
  type TribunalJudiciairePresident,
  type TribunalJudiciairePresidentsSorting,
  type PositionAlert,
  type PositionStatus,
  type RessortCount,
  TRIBUNAL_JUDICIAIRE_PRESIDENTS_DEFAULT_SORTING,
  TRIBUNAL_JUDICIAIRE_PRESIDENTS_PAGE_SIZE,
  useTribunalJudiciairePresidentsQuery,
} from '@queries/veille-des-postes.queries';

import { CenteredRessortLabel } from './CenteredRessortLabel';
import { JuridictionApplicationsLink } from './JuridictionApplicationsLink';
import { MagistratLink } from './MagistratLink';
import { PositionCommentPreview } from './PositionCommentPreview';
import { PositionStatusCell } from './PositionStatusCell';
import { type EditedPosition, PositionVacancySidePanel } from './PositionVacancySidePanel';

const SORTABLE_COLUMNS = new Set<string>([
  'installationDate',
  'juridiction',
  'name',
  'ressort',
  'status',
] satisfies TribunalJudiciairePresidentsSorting[number]['id'][]);

const NO_RESSORTS: RessortCount[] = [];

const COLUMNS_BESIDE_SIDE_PANEL = { applications: false, installationDate: false, status: false };

const h = createColumnHelper<TribunalJudiciairePresident>();

function editedPositionOf(row: TribunalJudiciairePresident): EditedPosition {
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

/** a magistrat holds one position only, and a juridiction without one is listed once */
function rowIdOf(president: TribunalJudiciairePresident): string {
  return president.magistrat?.id ?? president.juridiction.id;
}

function useTribunalJudiciairePresidentsColumns(props: {
  groupedRows: Set<string> | null;
  /** the ressort of the highlighted row: its merged cell is highlighted whole */
  highlightedRessortId: string | undefined;
  onPositionOpened: (row: TribunalJudiciairePresident) => void;
  /** a link of a row leaves the page: the row comes back into view on return */
  onRowLinkClick: (event: MouseEvent, rowId: string) => void;
  ressorts: RessortCount[];
  statusAndAlertCounts: StatusAndAlertCounts;
}) {
  const { formatMessage } = useIntl();
  const {
    groupedRows,
    highlightedRessortId,
    onPositionOpened,
    onRowLinkClick,
    ressorts,
    statusAndAlertCounts,
  } = props;
  const { paths } = useVeilleDesPostesSpace();

  return useMemo(() => {
    const counted = (values: { count: number; id: string; label: string }[]) =>
      values.map(({ count, id, label }) => ({
        id,
        label: formatMessage({ defaultMessage: '{label} ({count})' }, { count, label }),
      }));

    return [
      h.accessor('ressort.label', {
        cell: ({ getValue, row }) =>
          groupedRows ? (
            <CenteredRessortLabel groupId={row.original.ressort.id} label={getValue()} />
          ) : (
            <span className="font-medium">{getValue()}</span>
          ),
        header: formatMessage({ defaultMessage: 'Ressort' }),
        id: 'ressort',
        meta: {
          cellBackground: (row) =>
            groupedRows && row.original.ressort.id === highlightedRessortId
              ? 'bg-(--background-alt-blue-france)'
              : undefined,
          // one cell for the juridictions of a ressort, without line inside it
          cellClassName: (row) =>
            clsx(
              'relative border-r border-(--border-default-grey)',
              groupedRows?.has(row.id) &&
                "overflow-visible! after:absolute after:inset-x-0 after:-bottom-px after:h-px after:content-['']",
              groupedRows?.has(row.id) &&
                (row.original.ressort.id === highlightedRessortId
                  ? 'after:bg-(--background-alt-blue-france)'
                  : 'after:bg-(--background-default-grey)'),
            ),
          filters: {
            filterId: 'ressort',
            label: formatMessage({ defaultMessage: 'Ressort' }),
            type: 'enum',
            values: counted(ressorts),
          },
        },
        size: 200,
        sortDescFirst: false,
      }),
      h.accessor('juridiction.label', {
        header: formatMessage({ defaultMessage: 'Juridiction' }),
        id: 'juridiction',
        size: 220,
        sortDescFirst: false,
      }),
      h.accessor('magistrat', {
        cell: ({ getValue, row }) => {
          const magistrat = getValue();
          if (!magistrat) {
            return row.original.commentPreview === null ? (
              '-'
            ) : (
              <PositionCommentPreview
                commentPreview={row.original.commentPreview}
                onOpen={() => onPositionOpened(row.original)}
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
              isFormerHolder={row.original.status.id === 'VACANT'}
              magistrat={magistrat}
              onClick={onRowLinkClick}
              onCommentOpened={() => onPositionOpened(row.original)}
            />
          );
        },
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'name',
        size: 220,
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
          <PositionStatusCell
            alerts={row.original.alerts}
            editLabel={
              row.original.magistrat
                ? formatMessage({ defaultMessage: 'Modifier le statut' })
                : formatMessage({ defaultMessage: 'Commenter le poste' })
            }
            onOpen={() => onPositionOpened(row.original)}
            status={getValue()}
          />
        ),
        header: formatMessage({ defaultMessage: 'Alerte / statut' }),
        id: 'status',
        meta: { filters: statusAndAlertFilters(formatMessage, statusAndAlertCounts) },
        size: 200,
        sortDescFirst: false,
      }),
      h.accessor('applicationCount', {
        cell: ({ getValue, row }) => (
          <JuridictionApplicationsLink
            applicationCount={getValue()}
            juridiction={row.original.juridiction}
            onClick={onRowLinkClick}
            rowId={rowIdOf(row.original)}
            vivierPath={paths.VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER}
          />
        ),
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Candidatures' }),
        id: 'applications',
        size: 160,
      }),
    ];
  }, [
    formatMessage,
    groupedRows,
    highlightedRessortId,
    onPositionOpened,
    onRowLinkClick,
    paths,
    ressorts,
    statusAndAlertCounts,
  ]);
}

export function TribunalJudiciairePresidentsTable(props: {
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
        Math.ceil(rows / TRIBUNAL_JUDICIAIRE_PRESIDENTS_PAGE_SIZE) * TRIBUNAL_JUDICIAIRE_PRESIDENTS_PAGE_SIZE,
      ),
    [],
  );
  const { remember, revealedRowId } = useRowRevealedOnReturn();

  const { onColumnFiltersChange, onSortingChange, setTableState, tableState } = useDataTableUrlState({
    columnFilters: [] as (
      | { id: 'alert'; value: PositionAlert[] }
      | { id: 'deadline'; value: AlertDeadline[] }
      | { id: 'ressort'; value: string[] }
      | { id: 'status'; value: PositionStatus[] }
    )[],
    globalFilter: '',
    sorting: TRIBUNAL_JUDICIAIRE_PRESIDENTS_DEFAULT_SORTING,
  });

  // a saved link can carry a sort the API no longer accepts
  const [sort] = tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id)
      ? tableState.sorting
      : TRIBUNAL_JUDICIAIRE_PRESIDENTS_DEFAULT_SORTING;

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
  } = useTribunalJudiciairePresidentsQuery({
    alerts: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'alert')?.value,
      KNOWN_ALERTS,
    ),
    deadlines: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'deadline')?.value,
      KNOWN_DEADLINES,
    ),
    ressorts: stringValues(tableState.columnFilters.find((filter) => filter.id === 'ressort')?.value),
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

  const presidents = useMemo(() => data?.items ?? [], [data]);
  const statusAndAlertCounts = useMemo(
    () =>
      data
        ? { alerts: data.alerts, deadlines: data.deadlines, statuses: data.statuses }
        : NO_STATUS_AND_ALERT_COUNTS,
    [data],
  );
  // the juridictions of a ressort only follow each other when sorted by ressort
  const groupedRows = useMemo(
    () =>
      sorting[0]?.id === 'ressort'
        ? rowsInsideRessortGroups(
            presidents.map((president) => ({
              id: rowIdOf(president),
              ressortId: president.ressort.id,
            })),
          )
        : null,
    [presidents, sorting],
  );
  const editing = useEditedPosition(presidents, editedPositionOf, props.onSidePanelToggle, {
    isFetching,
    onEndReached: fetchMore,
    totalCount: data?.totalCount ?? 0,
  });
  // the row of the side panel or the one left for a magistrat's page
  const highlightedRowId = editing.edited?.id ?? revealedRowId;
  const table = useReactTable({
    columns: useTribunalJudiciairePresidentsColumns({
      groupedRows,
      highlightedRessortId: presidents.find((president) => rowIdOf(president) === highlightedRowId)?.ressort
        .id,
      onPositionOpened: editing.open,
      onRowLinkClick: remember,
      ressorts: data?.ressorts ?? NO_RESSORTS,
      statusAndAlertCounts,
    }),
    data: presidents,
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
              className="w-128"
              onChange={search.onChange}
              onClear={search.clear}
              placeholder={formatMessage({
                defaultMessage: 'Rechercher un ressort, une juridiction ou un magistrat',
              })}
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
            defaultMessage: 'Présidents de tribunaux judiciaires et de première instance',
          })}
          emptyLabel={
            tableState.globalFilter || tableState.columnFilters.length
              ? formatMessage({
                  defaultMessage: 'Aucune juridiction ne correspond aux filtres fournis',
                })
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
              VEILLE_ROW_CLASS,
              row.id === highlightedRowId && 'bg-(--background-alt-blue-france)',
              sorting[0]?.id === 'ressort' &&
                row.index > 0 &&
                presidents[row.index - 1]?.ressort.id !== row.original.ressort.id &&
                'border-t border-t-(--border-plain-blue-france)',
            )
          }
          scrollsWithPage
          table={table}
        />
      </div>
      <PositionVacancySidePanel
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
