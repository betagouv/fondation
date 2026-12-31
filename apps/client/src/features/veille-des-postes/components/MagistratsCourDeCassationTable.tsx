import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { type MouseEvent, type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { useEditedPoste } from '../hooks/useEditedPoste';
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
import { onceModalsClosed } from '@/shared/ui/modal';
import { SearchInput } from '@/shared/ui/search-input';
import { formatDateOnly } from '@/utils/date-only.util';
import { knownValues } from '@/utils/known-values.utils';
import {
  type AlertDeadline,
  type CourDeCassationFonction,
  type CourDeCassationFonctionCount,
  type MagistratCourDeCassation,
  type MagistratsCourDeCassationSorting,
  type PosteAlert,
  type PosteStatus,
  MAGISTRATS_COUR_DE_CASSATION_DEFAULT_SORTING,
  MAGISTRATS_COUR_DE_CASSATION_PAGE_SIZE,
  useMagistratsCourDeCassationQuery,
} from '@queries/veille-des-postes.queries';

import { MagistratLink } from './MagistratLink';
import { PosteStatusCell } from './PosteStatusCell';
import { type EditedPoste, VacancePosteSidePanel } from './VacancePosteSidePanel';

const SORTABLE_COLUMNS = new Set<string>([
  'installationDate',
  'name',
  'status',
] satisfies MagistratsCourDeCassationSorting[number]['id'][]);

const NO_POSTES: CourDeCassationFonctionCount[] = [];

const COLUMNS_BESIDE_SIDE_PANEL = { status: false };

const h = createColumnHelper<MagistratCourDeCassation>();

/** several magistrats share a poste of the Cour de cassation */
function rowIdOf({ magistrat }: MagistratCourDeCassation): string {
  return `${magistrat.id} ${magistrat.posteId}`;
}

function editedPosteOf(row: MagistratCourDeCassation): EditedPoste {
  return {
    alerts: row.alerts,
    commented: { magistratId: row.magistrat.id, posteId: row.magistrat.posteId },
    id: rowIdOf(row),
    installationDate: row.installationDate,
    juridictionLabel: null,
    magistrat: row.magistrat,
    status: row.status,
  };
}

function useMagistratsCourDeCassationColumns(props: {
  onPosteOpened: (row: MagistratCourDeCassation) => void;
  /** a link of a row leaves the page: the row comes back into view on return */
  onRowLinkClick: (event: MouseEvent, rowId: string) => void;
  statusAndAlertCounts: StatusAndAlertCounts;
}) {
  const { formatMessage } = useIntl();
  const { onPosteOpened, onRowLinkClick, statusAndAlertCounts } = props;

  return useMemo(
    () => [
      h.accessor('magistrat', {
        cell: ({ getValue, row }) => (
          <div className="flex flex-col items-start gap-1 leading-6">
            <MagistratLink
              commentPreview={getValue().commentPreview}
              isVacant={row.original.status.id === 'VACANT'}
              magistrat={getValue()}
              onClick={onRowLinkClick}
              onCommentOpened={() => onPosteOpened(row.original)}
              rowId={rowIdOf(row.original)}
            />
            {row.original.service.id === 'EXTRAORDINARY' && (
              <span className="text-xs leading-6">{row.original.service.label}</span>
            )}
          </div>
        ),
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
            editLabel={formatMessage({ defaultMessage: 'Modifier le statut' })}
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
    ],
    [formatMessage, onPosteOpened, onRowLinkClick, statusAndAlertCounts],
  );
}

export function MagistratsCourDeCassationTable(props: {
  filtersSlot: HTMLDivElement | null;
  fonction: CourDeCassationFonction;
  /** what goes between the filters and the table: the tabs of the fonctions count under the search and the filters */
  fonctionHeader: (fonctions: CourDeCassationFonctionCount[]) => ReactNode;
  onSidePanelToggle: (open: boolean) => void;
  titleSlot: HTMLSpanElement | null;
}) {
  const { formatMessage } = useIntl();
  // rounded to a page, so that scrolling within a page renders nothing new
  const [seenRows, setSeenRows] = useState(0);
  const onSeenRowsChange = useCallback(
    (rows: number) =>
      setSeenRows(
        Math.ceil(rows / MAGISTRATS_COUR_DE_CASSATION_PAGE_SIZE) * MAGISTRATS_COUR_DE_CASSATION_PAGE_SIZE,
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
    sorting: MAGISTRATS_COUR_DE_CASSATION_DEFAULT_SORTING,
  });

  // a saved link can carry a sort the API no longer accepts
  const [sort] = tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id) ? tableState.sorting : MAGISTRATS_COUR_DE_CASSATION_DEFAULT_SORTING;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    isPlaceholderData,
    refetch,
  } = useMagistratsCourDeCassationQuery({
    alerts: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'alert')?.value,
      KNOWN_ALERTS,
    ),
    deadlines: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'deadline')?.value,
      KNOWN_DEADLINES,
    ),
    fonctions: [props.fonction],
    search: tableState.globalFilter,
    sorting,
    statuses: knownValues(
      tableState.columnFilters.find((filter) => filter.id === 'status')?.value,
      KNOWN_STATUSES,
    ),
  });

  // the rows of the previous fonction stay as placeholder until those of the new one arrive
  const [loadedPoste, setLoadedPoste] = useState(props.fonction);
  if (!isPlaceholderData && loadedPoste !== props.fonction) setLoadedPoste(props.fonction);
  const magistrats = loadedPoste === props.fonction ? data : undefined;

  const search = useDataTableSearch(tableState.globalFilter, (globalFilter) =>
    setTableState((state) => ({ ...state, globalFilter })),
  );

  // counted under the search and the filters, whatever the fonction
  const fonctions = data?.fonctions ?? NO_POSTES;

  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const statusAndAlertCounts = useMemo(
    () =>
      magistrats
        ? { alerts: magistrats.alerts, deadlines: magistrats.deadlines, statuses: magistrats.statuses }
        : NO_STATUS_AND_ALERT_COUNTS,
    [magistrats],
  );
  const items = useMemo(() => magistrats?.items ?? [], [magistrats]);
  const editing = useEditedPoste(items, editedPosteOf, props.onSidePanelToggle, {
    isFetching,
    onEndReached: fetchMore,
    totalCount: magistrats?.totalCount ?? 0,
  });
  const { discard } = editing;
  const tableRef = useRef<HTMLDivElement>(null);
  // their row and its button leave with them: the tab above the table takes the focus, without scrolling back to it
  const closeOnMagistratGone = useCallback(() => {
    discard();
    onceModalsClosed(() =>
      tableRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true }),
    );
  }, [discard]);
  // the row of the side panel or the one left for a magistrat's page
  const highlightedRowId = editing.edited?.id ?? revealedRowId;
  const table = useReactTable({
    columns: useMagistratsCourDeCassationColumns({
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
        magistrats &&
        createPortal(<DataTableCount loaded={seenRows} total={magistrats.totalCount} />, props.titleSlot)}
      {props.filtersSlot &&
        createPortal(
          <div className="flex items-center justify-between gap-4">
            <DataTableFilters table={table} />
            <SearchInput
              className="w-72"
              onChange={search.onChange}
              onClear={search.clear}
              placeholder={formatMessage({ defaultMessage: 'Rechercher un magistrat' })}
              value={search.value}
            />
          </div>,
          props.filtersSlot,
        )}
      <div
        className={clsx('w-full transition-[width] duration-300 ease-out', editing.edited && 'md:w-[52%]')}
        ref={tableRef}
      >
        {props.fonctionHeader(
          // only the current tab beside the side panel, like the tabs of the page
          editing.edited ? fonctions.filter(({ id }) => id === props.fonction) : fonctions,
        )}
        <DataTable
          ariaLabel={formatMessage(
            { defaultMessage: '{fonction} de la Cour de cassation' },
            { fonction: fonctions.find(({ id }) => id === props.fonction)?.label },
          )}
          emptyLabel={
            tableState.globalFilter || tableState.columnFilters.length
              ? formatMessage({ defaultMessage: 'Aucun magistrat ne correspond aux filtres fournis' })
              : formatMessage({ defaultMessage: 'Aucun magistrat à ce poste' })
          }
          fluid
          isLoading={!isError && (isLoading || !magistrats)}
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
        onMagistratGone={closeOnMagistratGone}
        onNext={editing.next}
        onPrevious={editing.previous}
      />
    </>
  );
}
