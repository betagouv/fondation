import { useQuery } from '@tanstack/react-query';
import { createColumnHelper, getCoreRowModel, useReactTable, type CellContext } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import {
  DataTable,
  DataTableCount,
  DataTableFilters,
  loadFailureOf,
  rowCell,
  useDataTableUrlState,
} from '@/shared/ui/data-table';
import { stringValues } from '@/utils/known-values.utils';
import { openedPropositionSearch, ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedActionLogFiltersDto, ListedActionLogsDto } from '@api/types';
import {
  actionLogFiltersQuery,
  type ActionLogsFilters,
  useInfiniteActionLogsQuery,
} from '@queries/action-logs.queries';

type ListedActionLog = ListedActionLogsDto['items'][number];
type FilterId = 'actions' | 'kinds' | 'period' | 'personIds' | 'sessionIds';

// stable, so that the filters share the options fetched once
const selectActions = (filters: ListedActionLogFiltersDto) => filters.actions;
const selectKinds = (filters: ListedActionLogFiltersDto) => filters.kinds;
const selectPersons = (filters: ListedActionLogFiltersDto) => filters.persons;
const selectSessions = (filters: ListedActionLogFiltersDto) => filters.sessions;
const NO_PERIODS: ListedActionLogFiltersDto['periods'] = [];

const h = createColumnHelper<ListedActionLog>();

function AtCell(props: CellContext<ListedActionLog, unknown>) {
  const dateAndTime = useDateAndTime();

  return <FormattedMessage defaultMessage="{date} à {time}" values={dateAndTime(props.row.original.at)} />;
}

const personCell = rowCell<ListedActionLog>(({ impersonator, person }) =>
  impersonator ? (
    <FormattedMessage
      defaultMessage="{impersonator}, connecté en tant que {person}"
      values={{ impersonator: impersonator.label, person: person.label }}
    />
  ) : (
    person.label
  ),
);

const targetCell = rowCell<ListedActionLog>(({ target }) => {
  return target.page ? (
    <Link className="fr-reset-link underline-offset-4!" to={pathOf(target.page)}>
      {target.label}
    </Link>
  ) : (
    target.label
  );
});

function pathOf(page: NonNullable<ListedActionLog['target']['page']>): string {
  switch (page.type) {
    case 'APPEL_A_CANDIDATURES':
      return generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS, { appelId: page.appelId });
    case 'ORDRE_DU_JOUR':
      return generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, {
        ordreDuJourId: page.documentId,
        sessionId: page.sessionId,
      });
    case 'PROPOSITION':
      return `${generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId: page.sessionId })}${openedPropositionSearch(page.propositionId)}`;
    case 'PROCES_VERBAL':
      return generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW, {
        procesVerbalId: page.documentId,
        sessionId: page.sessionId,
      });
    case 'NOTICE_DE_RESTITUTION':
      return generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW, {
        noticeDeRestitutionId: page.documentId,
      });
    case 'SESSION':
      return generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId: page.sessionId });
    case 'USER':
      return generatePath(ROUTE_PATHS.ADMIN.USER_DETAIL, { userId: page.userId });
  }
}

function useActionLogColumns(periods: ListedActionLogFiltersDto['periods']) {
  const { formatMessage } = useIntl();

  return useMemo(
    () => [
      h.display({
        cell: AtCell,
        header: formatMessage({ defaultMessage: 'Date et heure' }),
        id: 'at',
        meta: {
          filters: {
            filterId: 'period',
            label: formatMessage({ defaultMessage: 'Période' }),
            multiple: false,
            type: 'enum',
            values: periods,
          },
        },
        size: 200,
      }),
      h.display({
        cell: personCell,
        header: formatMessage({ defaultMessage: 'Personne' }),
        id: 'person',
        meta: {
          filters: {
            filterId: 'personIds',
            label: formatMessage({ defaultMessage: 'Personne' }),
            query: { ...actionLogFiltersQuery, select: selectPersons },
            search: {
              emptyLabel: formatMessage({ defaultMessage: 'Aucune personne ne correspond à la recherche' }),
              label: formatMessage({ defaultMessage: 'Rechercher une personne' }),
            },
            type: 'asyncList',
          },
        },
        size: 260,
      }),
      h.display({
        cell: rowCell<ListedActionLog>(({ action }) => action.label),
        header: formatMessage({ defaultMessage: 'Action' }),
        id: 'action',
        meta: {
          filters: [
            {
              filterId: 'actions',
              label: formatMessage({ defaultMessage: 'Action' }),
              query: { ...actionLogFiltersQuery, select: selectActions },
              search: {
                emptyLabel: formatMessage({ defaultMessage: 'Aucune action ne correspond à la recherche' }),
                label: formatMessage({ defaultMessage: 'Rechercher une action' }),
              },
              type: 'asyncList',
            },
            {
              filterId: 'kinds',
              label: formatMessage({ defaultMessage: "Type d'action" }),
              query: { ...actionLogFiltersQuery, select: selectKinds },
              type: 'asyncList',
            },
          ],
        },
        size: 320,
      }),
      h.display({
        cell: targetCell,
        header: formatMessage({ defaultMessage: 'Cible' }),
        id: 'target',
        meta: {
          filters: {
            filterId: 'sessionIds',
            label: formatMessage({ defaultMessage: 'Session' }),
            query: { ...actionLogFiltersQuery, select: selectSessions },
            search: {
              emptyLabel: formatMessage({ defaultMessage: 'Aucune session ne correspond à la recherche' }),
              label: formatMessage({ defaultMessage: 'Rechercher une session' }),
            },
            type: 'asyncList',
          },
        },
        size: 360,
      }),
    ],
    [formatMessage, periods],
  );
}

export function AdminActionLogPage() {
  const { formatDate, formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const { onColumnFiltersChange, tableState } = useDataTableUrlState({
    columnFilters: [] as { id: FilterId; value: string[] }[],
  });
  const { data: options } = useQuery(actionLogFiltersQuery);

  const filterValue = (id: FilterId) => tableState.columnFilters.find((filter) => filter.id === id)?.value;
  // a saved or hand-edited link can hold anything: the API refuses an unknown value, and the table says so
  const filters: ActionLogsFilters = {
    actions: stringValues(filterValue('actions')) as ActionLogsFilters['actions'],
    kinds: stringValues(filterValue('kinds')) as ActionLogsFilters['kinds'],
    period: stringValues(filterValue('period'))[0] as ActionLogsFilters['period'],
    personIds: stringValues(filterValue('personIds')),
    sessionIds: stringValues(filterValue('sessionIds')),
  };
  const isFiltered =
    filters.actions.length + filters.kinds.length + filters.personIds.length + filters.sessionIds.length > 0;
  // no period chosen: the API reads its default one, which the filter shows checked
  const columnFilters =
    filters.period || !options
      ? tableState.columnFilters
      : [...tableState.columnFilters, { id: 'period' as const, value: [options.defaultPeriod] }];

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
  } = useInfiniteActionLogsQuery({ filters });

  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const columns = useActionLogColumns(options?.periods ?? NO_PERIODS);
  const lines = useMemo(() => data?.items ?? [], [data]);
  const table = useReactTable({
    columns,
    data: lines,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualFiltering: true,
    onColumnFiltersChange,
    state: { columnFilters },
  });

  return (
    <div className="fr-container fr-pt-8v fr-pb-16v">
      <Breadcrumb
        ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane pour l'Administration" })}
        breadcrumb={{
          currentPageLabel: formatMessage({ defaultMessage: 'Journal des actions' }),
          segments: breadcrumbRoot,
        }}
        id="administration-breadcrumb"
      />

      <PinnedHeader
        bar={(isPinned) => (
          <div className={clsx('flex flex-col gap-y-6', { 'fr-container': isPinned })}>
            <div>
              <h1 className="fr-h3 fr-mb-0">
                <FormattedMessage defaultMessage="Journal des actions" />
                {data && <DataTableCount loaded={lines.length} total={data.totalCount} />}
              </h1>
              {options && (
                <p className="fr-text--sm fr-mb-0">
                  <FormattedMessage
                    defaultMessage="Les actions sont conservées {retention} : chaque nuit, celles qui ont dépassé cette durée sont supprimées."
                    values={{ retention: options.retention }}
                  />
                  {options.oldestAt && (
                    <>
                      {' '}
                      <FormattedMessage
                        defaultMessage="Le journal remonte au {date} : les actions plus anciennes n'y figurent pas."
                        values={{ date: formatDate(options.oldestAt, { format: 'zonedDateShort' }) }}
                      />
                    </>
                  )}
                </p>
              )}
            </div>
            <DataTableFilters table={table} />
          </div>
        )}
        contentClassName="flex flex-col gap-y-6"
        pinnedBarClassName="fr-pt-6v"
      >
        <DataTable
          ariaLabel={formatMessage({ defaultMessage: 'Actions du journal' })}
          emptyLabel={
            isFiltered
              ? formatMessage({ defaultMessage: 'Aucune action ne correspond aux filtres fournis' })
              : formatMessage({ defaultMessage: 'Aucune action sur la période' })
          }
          fluid
          isLoading={isLoading}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          scrollsWithPage
          table={table}
        />
      </PinnedHeader>
    </div>
  );
}
