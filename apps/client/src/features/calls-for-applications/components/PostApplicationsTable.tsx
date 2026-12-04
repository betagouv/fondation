import Badge from '@codegouvfr/react-dsfr/Badge';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { DataTable, loadFailureOf } from '@/shared/ui/data-table';
import { Tooltip } from '@/shared/ui/tooltip';
import { TotalBadge } from '@/shared/ui/total-badge';
import { formatDateOnly } from '@/utils/date-only.util';
import { getMagistratDetailsPath } from '@/utils/route-path.utils';
import { type PostApplication, usePostApplicationsQuery } from '@queries/calls-for-applications.queries';

const h = createColumnHelper<PostApplication>();

function ApplicationStatusBadge(props: Pick<PostApplication, 'status' | 'withdrawnOn'>) {
  const badge = (
    <Badge as="span" noIcon severity={props.status.id === 'ACTIVE' ? 'success' : undefined} small>
      {props.status.label}
    </Badge>
  );
  if (!props.withdrawnOn) return badge;

  return (
    <Tooltip
      focusable
      label={
        <FormattedMessage
          defaultMessage="Candidature désactivée le {date}"
          values={{ date: formatDateOnly(props.withdrawnOn) }}
        />
      }
    >
      {badge}
    </Tooltip>
  );
}

function usePostApplicationsColumns() {
  const { formatMessage } = useIntl();

  return useMemo(
    () => [
      h.accessor('magistrat.lolfiId', {
        header: formatMessage({ defaultMessage: 'Identifiant' }),
        id: 'lolfiId',
        size: 120,
      }),
      h.accessor('magistrat.name', {
        cell: ({ getValue, row }) => (
          <div className="flex flex-col items-start gap-1 leading-6">
            {/* the span keeps the link inline: as a flex item it would draw the DSFR underline under its last line only */}
            <span>
              <Link
                className="fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left box-decoration-clone"
                to={getMagistratDetailsPath({ context: 'sg', magistratId: row.original.magistrat.id })}
              >
                {getValue()}
              </Link>
            </span>
            {/* a verified status is the usual case: only the one to check stands out */}
            {row.original.magistratStatus.id === 'UNVERIFIED' && (
              <Badge as="span" noIcon severity="warning" small>
                {row.original.magistratStatus.label}
              </Badge>
            )}
          </div>
        ),
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'magistrat',
        size: 320,
      }),
      h.accessor('submittedOn', {
        cell: ({ getValue, row }) => (
          <span className="flex flex-col gap-1">
            {formatDateOnly(getValue())}
            {row.original.modifiedOn && (
              <span className="text-xs leading-4.5 text-(--text-mention-grey)">
                <FormattedMessage
                  defaultMessage="Modifiée le {date}"
                  values={{ date: formatDateOnly(row.original.modifiedOn) }}
                />
              </span>
            )}
          </span>
        ),
        header: formatMessage({ defaultMessage: 'Date de candidature' }),
        id: 'submittedOn',
        size: 180,
      }),
      h.accessor('status', {
        cell: ({ getValue, row }) => (
          <ApplicationStatusBadge status={getValue()} withdrawnOn={row.original.withdrawnOn} />
        ),
        header: formatMessage({ defaultMessage: 'Statut' }),
        id: 'status',
        size: 120,
      }),
    ],
    [formatMessage],
  );
}

export function PostApplicationsTable(props: { callId: string; postId: string; postLabel: string }) {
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
  const table = useReactTable({
    columns: usePostApplicationsColumns(),
    data: useMemo(() => data?.items ?? [], [data]),
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (application) => application.id,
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
        scrollsWithPage
        table={table}
      />
    </div>
  );
}
