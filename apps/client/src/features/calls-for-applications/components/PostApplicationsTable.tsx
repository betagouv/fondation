import Button from '@codegouvfr/react-dsfr/Button';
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

import { ApplicationStatusBadge, UnverifiedMagistratBadge } from './ApplicationBadges';
import { APPLICATION_SIDE_PANEL_ID } from './ApplicationSidePanel';

const h = createColumnHelper<PostApplication>();

function ApplicationStatusCell(props: Pick<PostApplication, 'closedOn' | 'status' | 'withdrawnOn'>) {
  const badge = <ApplicationStatusBadge status={props.status} />;
  const label = props.closedOn ? (
    <FormattedMessage
      defaultMessage="Candidature close le {date}"
      values={{ date: formatDateOnly(props.closedOn) }}
    />
  ) : props.withdrawnOn ? (
    <FormattedMessage
      defaultMessage="Candidature désactivée le {date}"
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
            <UnverifiedMagistratBadge magistratStatus={row.original.magistratStatus} />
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
          <Button
            // a click on another row while the panel is open moves it rather than closing it
            aria-controls={APPLICATION_SIDE_PANEL_ID}
            nativeButtonProps={{
              'aria-label': formatMessage(
                { defaultMessage: 'Voir la candidature de {name}' },
                { name: row.original.magistrat.name },
              ),
            }}
            onClick={() => onOpen(row.original.id)}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Voir la candidature" />
          </Button>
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
  onOpenApplication: (applicationId: string) => void;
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
  const table = useReactTable({
    columns: usePostApplicationsColumns(props.onOpenApplication),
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
