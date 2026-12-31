import { Tabs } from '@base-ui/react/tabs';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useCallback, useMemo } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { DataTable, loadFailureOf } from '@/shared/ui/data-table';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly } from '@/utils/date-only.util';
import {
  type ListedCandidatureStatus,
  type PosteCandidature,
  usePosteCandidaturesQuery,
} from '@queries/appels-a-candidatures.queries';

import { CandidatureStatusBadge } from './CandidatureBadges';
import { CandidatureMagistratCell, CandidatureSubmittedOnCell } from './CandidatureCells';
import {
  CandidatureSidePanel,
  OpenCandidatureButton,
  useFocusOpenButtonOnClose,
} from './CandidatureSidePanel';
import { CandidatureStatusTabs } from './CandidatureStatusTabs';

const EMPTY_LABELS = defineMessages({
  ACTIVE: { defaultMessage: 'Aucune candidature active' },
  ALL: { defaultMessage: 'Aucune candidature' },
  CLOSED: { defaultMessage: 'Aucune candidature close' },
  INACTIVE: { defaultMessage: 'Aucune candidature retirée' },
} satisfies Record<ListedCandidatureStatus, { defaultMessage: string }>);

const h = createColumnHelper<PosteCandidature>();
const idOf = (candidature: PosteCandidature) => candidature.id;
const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = { actions: false, status: false };
// the tab already says the status of its candidatures
const COLUMNS_HIDDEN_UNDER_A_STATUS = { status: false };

function CandidatureStatusCell(props: Pick<PosteCandidature, 'closedOn' | 'status' | 'withdrawnOn'>) {
  const badge = <CandidatureStatusBadge status={props.status} />;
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
function usePosteCandidaturesColumns(onOpen: (candidatureId: string) => void) {
  const { formatMessage } = useIntl();

  return useMemo(
    () => [
      h.accessor('magistrat.lolfiId', {
        header: formatMessage({ defaultMessage: 'Identifiant' }),
        id: 'lolfiId',
        size: 120,
      }),
      h.accessor('magistrat.name', {
        cell: ({ row }) => <CandidatureMagistratCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'magistrat',
        size: 320,
      }),
      h.accessor('submittedOn', {
        cell: ({ row }) => <CandidatureSubmittedOnCell {...row.original} />,
        header: formatMessage({ defaultMessage: 'Date de candidature' }),
        id: 'submittedOn',
        size: 180,
      }),
      h.accessor('status', {
        cell: ({ getValue, row }) => (
          <CandidatureStatusCell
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
          <OpenCandidatureButton
            candidatureId={row.original.id}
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

export function PosteCandidaturesTable(props: {
  appelId: string;
  className?: string;
  /** @warning must stay stable: the columns are built again when it changes */
  onOpenCandidature: (candidatureId: string | null) => void;
  onStatusChange: (status: ListedCandidatureStatus) => void;
  /** @warning must stay stable */
  onUnsavedChange: (isUnsaved: boolean) => void;
  openedCandidatureId: string | null;
  posteId: string;
  posteLabel: string;
  status: ListedCandidatureStatus;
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
  } = usePosteCandidaturesQuery({ appelId: props.appelId, posteId: props.posteId, status: props.status });
  // the placeholder only keeps the counts of the tabs
  const listed = isPlaceholderData ? undefined : data;
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  const items = useMemo(() => listed?.items ?? [], [listed]);
  const { onOpenCandidature, openedCandidatureId } = props;
  const table = useReactTable({
    columns: usePosteCandidaturesColumns(onOpenCandidature),
    data: items,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (candidature) => candidature.id,
    state: {
      columnVisibility: openedCandidatureId
        ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL
        : props.status === 'ALL'
          ? {}
          : COLUMNS_HIDDEN_UNDER_A_STATUS,
    },
  });
  useFocusOpenButtonOnClose(openedCandidatureId);
  const navigation = useRowNavigation({
    activeId: openedCandidatureId,
    idOf,
    loaded: { isFetching, onEndReached: fetchMore, totalCount: listed?.totalCount ?? 0 },
    onMove: useCallback(
      (candidature: PosteCandidature) => onOpenCandidature(candidature.id),
      [onOpenCandidature],
    ),
    rows: items,
  });

  return (
    <Tabs.Root className={props.className} onValueChange={props.onStatusChange} value={props.status}>
      <CandidatureStatusTabs statuses={data?.statuses} />
      <Tabs.Panel tabIndex={-1} value={props.status}>
        <DataTable
          ariaLabel={formatMessage(
            { defaultMessage: 'Candidatures reçues pour le poste {poste}' },
            { poste: props.posteLabel },
          )}
          emptyLabel={formatMessage(EMPTY_LABELS[props.status])}
          fluid
          isLoading={!isError && (isLoading || isPlaceholderData)}
          loadError={loadFailureOf({ fetchNextPage, isError, isFetching, isFetchNextPageError, refetch })}
          onEndReached={fetchMore}
          revealedRowId={openedCandidatureId}
          rowTint={(row) =>
            row.id === openedCandidatureId ? 'bg-(--background-alt-blue-france)' : undefined
          }
          scrollsWithPage
          table={table}
        />
      </Tabs.Panel>
      <CandidatureSidePanel
        appelId={props.appelId}
        candidatureId={openedCandidatureId}
        navigation={{ onNext: navigation.next, onPrevious: navigation.previous }}
        onClose={() => onOpenCandidature(null)}
        onUnsavedChange={props.onUnsavedChange}
      />
    </Tabs.Root>
  );
}
