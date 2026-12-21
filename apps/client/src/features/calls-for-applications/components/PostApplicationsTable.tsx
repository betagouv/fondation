import { Tabs } from '@base-ui/react/tabs';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useMemo } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { DataTable, loadFailureOf } from '@/shared/ui/data-table';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly } from '@/utils/date-only.util';
import {
  type ListedApplicationStatus,
  type PostApplication,
  usePostApplicationsQuery,
} from '@queries/calls-for-applications.queries';

import { ApplicationStatusBadge } from './ApplicationBadges';
import { ApplicationMagistratCell, ApplicationSubmittedOnCell } from './ApplicationCells';
import {
  ApplicationSidePanel,
  OpenApplicationButton,
  useFocusOpenButtonOnClose,
} from './ApplicationSidePanel';
import { ApplicationStatusTabs } from './ApplicationStatusTabs';

const EMPTY_LABELS = defineMessages({
  ACTIVE: { defaultMessage: 'Aucune candidature active' },
  ALL: { defaultMessage: 'Aucune candidature' },
  CLOSED: { defaultMessage: 'Aucune candidature close' },
  INACTIVE: { defaultMessage: 'Aucune candidature retirée' },
} satisfies Record<ListedApplicationStatus, { defaultMessage: string }>);

const h = createColumnHelper<PostApplication>();
const idOf = (application: PostApplication) => application.id;
const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = { actions: false, status: false };
// the tab already says the status of its applications
const COLUMNS_HIDDEN_UNDER_A_STATUS = { status: false };

function ApplicationStatusCell(props: Pick<PostApplication, 'closedOn' | 'status' | 'withdrawnOn'>) {
  const badge = <ApplicationStatusBadge status={props.status} />;
  const label = props.closedOn ? (
    <FormattedMessage
      defaultMessage="Candidature close le {date} par la nomination du magistrat"
      values={{ date: formatDateOnly(props.closedOn) }}
    />
  ) : props.withdrawnOn ? (
    <FormattedMessage
      defaultMessage="Candidature retirée le {date}"
      values={{ date: formatDateOnly(props.withdrawnOn) }}
    />
  ) : null;
  if (!label) return badge;

  return (
    <Tooltip focusable label={label}>
      {badge}
    </Tooltip>
  );
}

/** @warning onOpen must stay stable: the columns are built again when it changes */
function usePostApplicationsColumns(onOpen: (applicationId: string) => void) {
  const { formatMessage } = useIntl();

  return useMemo(
    () => [
      h.accessor('magistrat.lolfiId', {
        header: formatMessage({ defaultMessage: 'Identifiant' }),
        id: 'lolfiId',
        size: 120,
      }),
      h.accessor('magistrat.name', {
        cell: ({ row }) => <ApplicationMagistratCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'magistrat',
        size: 320,
      }),
      h.accessor('submittedOn', {
        cell: ({ row }) => <ApplicationSubmittedOnCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Date de candidature' }),
        id: 'submittedOn',
        size: 180,
      }),
      h.accessor('status', {
        cell: ({ getValue, row }) => (
          <ApplicationStatusCell
            closedOn={row.original.closedOn}
            status={getValue()}
            withdrawnOn={row.original.withdrawnOn}
          />
        ),
        header: formatMessage({ defaultMessage: 'Statut' }),
        id: 'status',
        size: 120,
      }),
      h.display({
        cell: ({ row }) => (
          <OpenApplicationButton
            applicationId={row.original.id}
            magistratName={row.original.magistrat.name}
            onClick={() => onOpen(row.original.id)}
          />
        ),
        header: formatMessage({ defaultMessage: 'Actions' }),
        id: 'actions',
        minSize: 190,
        size: 190,
      }),
    ],
    [formatMessage, onOpen],
  );
}

export function PostApplicationsTable(props: {
  callId: string;
  /** @warning must stay stable: the columns are built again when it changes */
  onOpenApplication: (applicationId: string | null) => void;
  onStatusChange: (status: ListedApplicationStatus) => void;
  openedApplicationId: string | null;
  postId: string;
  postLabel: string;
  status: ListedApplicationStatus;
}) {
  const { formatMessage } = useIntl();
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
  } = usePostApplicationsQuery({ callId: props.callId, postId: props.postId, status: props.status });
  // the placeholder only keeps the counts of the tabs
  const listed = isPlaceholderData ? undefined : data;
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const items = useMemo(() => listed?.items ?? [], [listed]);
  const { onOpenApplication, openedApplicationId } = props;
  const table = useReactTable({
    columns: usePostApplicationsColumns(onOpenApplication),
    data: items,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (application) => application.id,
    state: {
      columnVisibility: openedApplicationId
        ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL
        : props.status === 'ALL'
          ? {}
          : COLUMNS_HIDDEN_UNDER_A_STATUS,
    },
  });
  useFocusOpenButtonOnClose(openedApplicationId);
  const navigation = useRowNavigation({
    activeId: openedApplicationId,
    idOf,
    loaded: { isFetching, onEndReached: fetchMore, totalCount: listed?.totalCount ?? 0 },
    onMove: useCallback(
      (application: PostApplication) => onOpenApplication(application.id),
      [onOpenApplication],
    ),
    rows: items,
  });

  return (
    <Tabs.Root className="contents" onValueChange={props.onStatusChange} value={props.status}>
      <ApplicationStatusTabs className="-col-end-1" statuses={data?.statuses} />
      <Tabs.Panel className="-col-end-1 self-start" tabIndex={-1} value={props.status}>
        <DataTable
          ariaLabel={formatMessage(
            { defaultMessage: 'Candidatures reçues pour le poste {post}' },
            { post: props.postLabel },
          )}
          emptyLabel={formatMessage(EMPTY_LABELS[props.status])}
          fluid
          isLoading={!isError && (isLoading || isPlaceholderData)}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          revealedRowId={openedApplicationId}
          rowTint={(row) =>
            row.id === openedApplicationId ? 'bg-(--background-alt-blue-france)' : undefined
          }
          scrollsWithPage
          table={table}
        />
      </Tabs.Panel>
      <ApplicationSidePanel
        applicationId={openedApplicationId}
        callId={props.callId}
        navigation={{ onNext: navigation.next, onPrevious: navigation.previous }}
        onClose={() => onOpenApplication(null)}
      />
    </Tabs.Root>
  );
}
