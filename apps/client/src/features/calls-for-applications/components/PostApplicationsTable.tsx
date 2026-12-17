import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { DataTable, loadFailureOf } from '@/shared/ui/data-table';
import { Tooltip } from '@/shared/ui/tooltip';
import { TotalBadge } from '@/shared/ui/total-badge';
import { formatDateOnly } from '@/utils/date-only.util';
import { type PostApplication, usePostApplicationsQuery } from '@queries/calls-for-applications.queries';

import { ApplicationStatusBadge } from './ApplicationBadges';
import { ApplicationMagistratCell, ApplicationSubmittedOnCell } from './ApplicationCells';
import {
  ApplicationSidePanel,
  OpenApplicationButton,
  useFocusOpenButtonOnClose,
} from './ApplicationSidePanel';

const h = createColumnHelper<PostApplication>();
const idOf = (application: PostApplication) => application.id;
const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = { actions: false, status: false };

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
        size: 180,
      }),
    ],
    [formatMessage, onOpen],
  );
}

export function PostApplicationsTable(props: {
  callId: string;
  /** @warning must stay stable: the columns are built again when it changes */
  onOpenApplication: (applicationId: string | null) => void;
  openedApplicationId: string | null;
  postId: string;
  postLabel: string;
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
    refetch,
  } = usePostApplicationsQuery({ callId: props.callId, postId: props.postId });
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const items = useMemo(() => data?.items ?? [], [data]);
  const { onOpenApplication, openedApplicationId } = props;
  const table = useReactTable({
    columns: usePostApplicationsColumns(onOpenApplication),
    data: items,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (application) => application.id,
    state: { columnVisibility: openedApplicationId ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL : {} },
  });
  useFocusOpenButtonOnClose(openedApplicationId);
  const navigation = useRowNavigation({
    activeId: openedApplicationId,
    idOf,
    loaded: { isFetching, onEndReached: fetchMore, totalCount: data?.totalCount ?? 0 },
    onMove: useCallback(
      (application: PostApplication) => onOpenApplication(application.id),
      [onOpenApplication],
    ),
    rows: items,
  });

  return (
    <div className="flex flex-col gap-4">
      {/* names the post: a call with one post has no selector to show it */}
      <TotalBadge
        value={
          <FormattedMessage
            defaultMessage="{count, plural, one {# candidature} other {# candidatures}}"
            values={{ count: data?.totalCount ?? 0 }}
          />
        }
      >
        {props.postLabel}
      </TotalBadge>
      <div
        className={clsx(
          'w-full transition-[width] duration-300 ease-out',
          openedApplicationId && 'md:w-[52%]',
        )}
      >
        <DataTable
          ariaLabel={formatMessage(
            { defaultMessage: 'Candidatures reçues pour le poste {post}' },
            { post: props.postLabel },
          )}
          emptyLabel={formatMessage({ defaultMessage: 'Aucune candidature pour ce poste' })}
          fluid
          isLoading={!isError && isLoading}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          revealedRowId={openedApplicationId}
          rowTint={(row) =>
            row.id === openedApplicationId ? 'bg-(--background-alt-blue-france)' : undefined
          }
          scrollsWithPage
          table={table}
        />
      </div>
      <ApplicationSidePanel
        applicationId={openedApplicationId}
        callId={props.callId}
        navigation={{ onNext: navigation.next, onPrevious: navigation.previous }}
        onClose={() => onOpenApplication(null)}
      />
    </div>
  );
}
