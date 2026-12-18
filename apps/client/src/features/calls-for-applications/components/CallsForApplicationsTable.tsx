import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { CommentPreviewIcon } from '@/shared/components/comment-preview-icon';
import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { DataTable, DataTableFilters, loadFailureOf, useDataTableUrlState } from '@/shared/ui/data-table';
import { formatDateOnly } from '@/utils/date-only.util';
import { knownValues, stringValues } from '@/utils/known-values.utils';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  CALLS_FOR_APPLICATIONS_DEFAULT_SORTING,
  type CallForApplications,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  type CallsForApplicationsPeriod,
  type CallsForApplicationsSorting,
  defaultCallsForApplicationsYears,
  useCallsForApplicationsQuery,
} from '@queries/calls-for-applications.queries';

import { ActiveApplicationCount } from './ActiveApplicationCount';
import { CallForApplicationsActions } from './CallForApplicationsActions';
import { CallForApplicationsChange } from './CallForApplicationsChange';
import { CallForApplicationsDocumentIcon } from './CallForApplicationsDocumentIcon';
import { CallForApplicationsStatusBadge } from './CallForApplicationsStatusBadge';
import { callTargetsOf, TargetTags, targetsShownOf } from './TargetTags';

const h = createColumnHelper<CallForApplications>();

function CallTargetsCell(props: { call: CallForApplications }) {
  const targets = callTargetsOf(props.call, { precisionsInBadges: true });
  const shown = targetsShownOf(props.call);

  return <TargetTags others={targets.slice(shown)} small targets={targets.slice(0, shown)} />;
}

type FilterValues = { id: string; label: string }[];

function useCallsForApplicationsColumns(props: {
  statuses: FilterValues;
  types: FilterValues;
  years: FilterValues;
}) {
  const { formatDate, formatMessage } = useIntl();
  const { statuses, types, years } = props;

  return useMemo(
    () => [
      h.accessor('type.label', {
        cell: ({ getValue, row }) => (
          // the link in a div rather than a span: the tooltip of the icon holds a block
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <Link
                className="fr-link fr-link--sm fr-reset-link whitespace-nowrap underline-offset-4!"
                state={FROM_PARENT}
                to={generatePath(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS, {
                  callId: row.original.id,
                })}
              >
                {getValue()}
              </Link>
              <CommentPreviewIcon commentPreview={row.original.comment} />
            </div>
            {row.original.canListApplications && (
              <span className="text-xs leading-4.5 text-(--text-mention-grey)">
                <ActiveApplicationCount count={row.original.activeApplicationCount} />
              </span>
            )}
          </div>
        ),
        header: formatMessage({ defaultMessage: "Type d'appel" }),
        id: 'type',
        size: 140,
        // the filters follow the columns: the year, spanning the whole period of a call, comes first
        meta: {
          filters: [
            {
              filterId: 'years',
              label: formatMessage({ defaultMessage: 'Année' }),
              type: 'enum',
              values: years,
            },
            {
              filterId: 'types',
              label: formatMessage({ defaultMessage: 'Type' }),
              type: 'enum',
              values: types,
            },
          ],
        },
      }),
      h.accessor('targetLabel', {
        cell: ({ row }) => <CallTargetsCell call={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Cible' }),
        id: 'target',
        size: 325,
      }),
      h.accessor('createdOn', {
        cell: ({ getValue, row }) => {
          return (
            <span className="flex flex-col gap-1">
              {formatDateOnly(getValue())}
              {row.original.lastUpdate && (
                <span className="text-xs leading-4.5 text-(--text-mention-grey)">
                  <FormattedMessage
                    defaultMessage="Dernière mise à jour le {date}"
                    values={{ date: formatDate(row.original.lastUpdate.at, { format: 'zonedDateShort' }) }}
                  />
                </span>
              )}
            </span>
          );
        },
        header: formatMessage({ defaultMessage: 'Date de création' }),
        id: 'createdOn',
        size: 145,
      }),
      h.accessor('publishedOn', {
        cell: ({ getValue }) => {
          const publishedOn = getValue();
          return publishedOn ? formatDateOnly(publishedOn) : '-';
        },
        header: formatMessage({ defaultMessage: 'Date de publication' }),
        id: 'publishedOn',
        size: 150,
      }),
      h.accessor('deadline', {
        cell: ({ getValue }) => {
          const deadline = getValue();
          return deadline ? formatDateOnly(deadline) : '-';
        },
        header: formatMessage({ defaultMessage: 'Date limite' }),
        id: 'deadline',
        size: 105,
      }),
      h.accessor('status', {
        cell: ({ getValue, row }) => (
          // divs since the tooltip of the icon renders one
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <CallForApplicationsStatusBadge status={getValue()} />
              <CallForApplicationsDocumentIcon document={row.original.document} />
            </div>
            {row.original.published && (
              <span className="text-xs leading-4.5 text-(--text-mention-grey)">
                <FormattedMessage
                  defaultMessage="le {change}"
                  values={{ change: <CallForApplicationsChange change={row.original.published} /> }}
                />
              </span>
            )}
          </div>
        ),
        header: formatMessage({ defaultMessage: 'Statut' }),
        id: 'status',
        meta: {
          filters: {
            filterId: 'statuses',
            label: formatMessage({ defaultMessage: 'Statut' }),
            type: 'enum',
            values: statuses,
          },
        },
        size: 130,
      }),
      h.display({
        cell: ({ row }) => <CallForApplicationsActions call={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Actions' }),
        id: 'actions',
        size: 130,
      }),
    ],
    [formatDate, formatMessage, statuses, types, years],
  );
}

const YEAR = /^\d{4}$/;
const SORTABLE_COLUMNS = new Set<string>([
  'createdOn',
  'deadline',
  'publishedOn',
  'status',
  'type',
] satisfies NonNullable<CallsForApplicationsSorting[number]>['id'][]);
const KNOWN_STATUSES: Record<CallForApplicationsStatus, true> = { PUBLISHED: true, UNPUBLISHED: true };
const KNOWN_TYPES: Record<CallForApplicationsType, true> = { CCASS: true, GENERAL: true, SPECIFIC: true };
const NO_VALUES: FilterValues = [];

export function CallsForApplicationsTable(props: {
  /** the place of the page header where the filters go, as in the veille des postes */
  filtersSlot: HTMLDivElement | null;
  period: CallsForApplicationsPeriod;
}) {
  const { formatMessage } = useIntl();
  const [defaultFilters] = useState(() => [{ id: 'years', value: defaultCallsForApplicationsYears() }]);
  const { onColumnFiltersChange, onSortingChange, tableState } = useDataTableUrlState({
    // the spec opens on the current year. Once every year is unchecked, the link keeps an empty filter: every year
    columnFilters: defaultFilters as (
      | { id: 'statuses'; value: unknown }
      | { id: 'types'; value: unknown }
      | { id: 'years'; value: unknown }
    )[],
    sorting: CALLS_FOR_APPLICATIONS_DEFAULT_SORTING,
  });
  // a saved link can carry a sort the API does not accept
  const [sort] = tableState.sorting;
  const sorting =
    sort && SORTABLE_COLUMNS.has(sort.id) ? tableState.sorting : CALLS_FOR_APPLICATIONS_DEFAULT_SORTING;
  const filterOf = (id: string) => tableState.columnFilters.find((filter) => filter.id === id)?.value;
  const checkedYears = stringValues(filterOf('years')).filter((year) => YEAR.test(year));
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
  } = useCallsForApplicationsQuery({
    period: props.period,
    sorting,
    statuses: knownValues(filterOf('statuses'), KNOWN_STATUSES),
    types: knownValues(filterOf('types'), KNOWN_TYPES),
    years: checkedYears,
  });
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const checkedYearsJson = JSON.stringify(checkedYears);
  // a checked year stays offered, else it could not be unchecked
  const years = useMemo(
    () =>
      [...new Set([...(data?.years.map(String) ?? []), ...(JSON.parse(checkedYearsJson) as string[])])]
        .toSorted((a, b) => b.localeCompare(a))
        .map((year) => ({ id: year, label: year })),
    [data?.years, checkedYearsJson],
  );
  const table = useReactTable({
    columns: useCallsForApplicationsColumns({
      statuses: data?.statuses ?? NO_VALUES,
      types: data?.types ?? NO_VALUES,
      years,
    }),
    data: useMemo(() => data?.items ?? [], [data]),
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (call) => call.id,
    manualFiltering: true,
    manualSorting: true,
    onColumnFiltersChange,
    onSortingChange,
    state: { columnFilters: tableState.columnFilters, sorting },
  });

  return (
    <>
      {props.filtersSlot && createPortal(<DataTableFilters table={table} />, props.filtersSlot)}
      <DataTable
        ariaLabel={
          props.period === 'PAST'
            ? formatMessage({ defaultMessage: 'Appels à candidatures passés' })
            : formatMessage({ defaultMessage: 'Appels à candidatures en cours' })
        }
        emptyLabel={
          JSON.stringify(tableState.columnFilters) !== JSON.stringify(defaultFilters)
            ? formatMessage({ defaultMessage: 'Aucun appel à candidatures ne correspond aux filtres' })
            : formatMessage({ defaultMessage: 'Aucun appel à candidatures' })
        }
        fluid
        isLoading={!isError && isLoading}
        loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
        onEndReached={fetchMore}
        scrollsWithPage
        table={table}
      />
    </>
  );
}
