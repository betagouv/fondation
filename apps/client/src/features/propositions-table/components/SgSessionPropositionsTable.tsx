import { createColumnHelper, type Row, type RowSelectionState } from '@tanstack/react-table';
import { useQueryState } from 'nuqs';
import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { usePropositionsTable, type SessionOutcome } from '../context/propositions-table.context';
import { PropositionsTableProvider } from '../context/PropositionsTableProvider';
import { useExportFailure } from '../hooks/useExportFailure';
import { useSessionPropositionsFilters } from '../hooks/useSessionPropositionsFilters';
import { useSessionPropositionsTable } from '../hooks/useSessionPropositionsTable';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { PropositionLockEnumMessages } from '@/shared/enums/proposition-lock.enum';
import { rowCell, useSelectionColumn } from '@/shared/ui/data-table';
import { SIDE_PANEL_PROPOSITION_PARAM } from '@/utils/route-path.utils';
import {
  useListPropositionsAsExcelMutation,
  usePropositionsStatusCountsQuery,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

import { AffectationVersionStatusBadge } from './AffectationVersionStatusBadge';
import { SidePanelTrigger } from './cells/magistrat-side-panel/components/SidePanelTrigger';
import { ObservantsCell } from './cells/ObservantsCell';
import { PropositionOutcome } from './cells/proposition-outcome/PropositionOutcome';
import { PropositionStatusCell } from './cells/PropositionStatusCell';
import { RapporteursCell } from './cells/rapporteurs/RapporteursCell';
import { PropositionTargetPosteCell } from './cells/targeted-poste/PropositionTargetPosteCell';
import { PropositionsAutoAffectationButton } from './PropositionsAutoAffectationButton';
import { PropositionsBulkActions } from './PropositionsBulkActions';
import { PropositionsExportButton } from './PropositionsExportButton';
import { PropositionsPublishButton } from './PropositionsPublishButton';
import { PropositionsSelectionBar } from './PropositionsSelectionBar';
import { PropositionsStatusBadges } from './PropositionsStatusBadges';
import { SessionPropositionsTable } from './SessionPropositionsTable';

const h = createColumnHelper<SessionProposition>();

const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = {
  observants: false,
  outcome: false,
  priorities: false,
  rapporteurs: false,
  select: false,
  status: false,
};

const propositionNumberCell = rowCell<SessionProposition>(
  (proposition) => proposition.content.numeroDeProposition,
);
const magistratCell = rowCell<SessionProposition>((proposition) => (
  <SidePanelTrigger proposition={proposition} />
));
const posteCibleCell = rowCell<SessionProposition>((proposition) => (
  <PropositionTargetPosteCell proposition={proposition} />
));
const observantsCell = rowCell<SessionProposition>((proposition) => (
  <ObservantsCell proposition={proposition} />
));
const prioritiesCell = rowCell<SessionProposition>((proposition) => (
  <PriorityBadgeList priorities={proposition.priorities} />
));
const rapporteursCell = rowCell<SessionProposition>((proposition) => (
  <RapporteursCell proposition={proposition} />
));
const outcomeCell = rowCell<SessionProposition>((proposition) => (
  <PropositionOutcome proposition={proposition} />
));
const statusCell = rowCell<SessionProposition>((proposition) => (
  <PropositionStatusCell status={proposition.content.status} />
));

function useSgSessionPropositionsColumns() {
  const { formatMessage } = useIntl();
  const filters = useSessionPropositionsFilters();

  return useMemo(
    () => [
      h.accessor('content.numeroDeProposition', {
        id: 'propositionNumber',
        cell: propositionNumberCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'N°' }),
        size: 42,
        sortDescFirst: true,
      }),

      h.accessor('content.nomMagistrat', {
        id: 'name',
        cell: magistratCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        size: 250,
      }),

      h.accessor('content.posteCible', {
        id: 'targetedGrade',
        cell: posteCibleCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        size: 240,
        sortDescFirst: true,
      }),

      h.accessor('content.observants', {
        id: 'observants',
        cell: observantsCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Observant(s)' }),
        size: 170,
      }),

      h.accessor('priorities', {
        id: 'priorities',
        cell: prioritiesCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Priorité(s)' }),
        meta: { filters: filters.priorities },
        size: 110,
      }),

      h.accessor('rapporteurs', {
        id: 'rapporteurs',
        cell: rapporteursCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        meta: { filters: filters.rapporteurs },
        size: 130,
      }),

      h.accessor('content.outcome', {
        id: 'outcome',
        cell: outcomeCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Issue' }),
        meta: { filters: filters.outcomes },
        size: 80,
      }),

      h.accessor('content.status', {
        id: 'status',
        cell: statusCell,
        enableSorting: false,
        header: () => (
          <span className="block text-center">{formatMessage({ defaultMessage: 'Statut' })}</span>
        ),
        size: 120,
      }),
    ],
    [filters, formatMessage],
  );
}

function SgSessionPropositionsTableInner(
  props: PropsWithChildren<{
    filtersSlot?: Element | null;
    headerSlot?: Element | null;
    onSelectingChange?: (isSelecting: boolean) => void;
    scrollsWithPage?: boolean;
    toolbarSlot?: Element | null;
  }>,
) {
  const { formatMessage } = useIntl();
  const { canManage, sessionId } = usePropositionsTable();
  const [openedProposition] = useQueryState(SIDE_PANEL_PROPOSITION_PARAM);
  const propositionColumns = useSgSessionPropositionsColumns();
  const exportAsExcel = useListPropositionsAsExcelMutation();
  const onExportFailure = useExportFailure();
  const { data: counts } = usePropositionsStatusCountsQuery({ sessionId });

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const clearSelection = useCallback(() => setRowSelection({}), []);
  const deselect = useCallback(
    (propositionIds: readonly string[]) =>
      setRowSelection((current) =>
        Object.fromEntries(Object.entries(current).filter(([id]) => !propositionIds.includes(id))),
      ),
    [],
  );

  const markedLabel = useCallback(
    (row: Row<SessionProposition>) => {
      const { lockedReason } = row.original.content;
      return lockedReason ? formatMessage(PropositionLockEnumMessages[lockedReason]) : null;
    },
    [formatMessage],
  );

  const selectionColumn = useSelectionColumn<SessionProposition>({ markedLabel });

  const columns = useMemo(
    () => (canManage ? [selectionColumn, ...propositionColumns] : propositionColumns),
    [propositionColumns, canManage, selectionColumn],
  );
  const propositionsTable = useSessionPropositionsTable({
    columns,
    columnVisibility: openedProposition ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL : undefined,
    onRowSelectionChange: canManage ? setRowSelection : undefined,
    rowSelection,
    sessionId,
  });

  const selectedPropositions = useMemo(
    () => propositionsTable.propositions.filter(({ id }) => rowSelection[id]),
    [propositionsTable.propositions, rowSelection],
  );

  const hasSelection = selectedPropositions.length > 0;

  const latestOnSelectingChange = useRef(props.onSelectingChange);
  useEffect(() => {
    latestOnSelectingChange.current = props.onSelectingChange;
  });

  useEffect(() => {
    latestOnSelectingChange.current?.(hasSelection);
  }, [hasSelection]);

  useEffect(() => () => latestOnSelectingChange.current?.(false), []);

  return (
    <SessionPropositionsTable
      filtersSlot={props.filtersSlot}
      isSelecting={hasSelection}
      narrowsBesideSidePanel
      propositionsTable={propositionsTable}
      scrollsWithPage={props.scrollsWithPage}
      summary={
        hasSelection ? (
          <PropositionsSelectionBar
            selectedCount={selectedPropositions.length}
            totalCount={propositionsTable.totalCount}
          />
        ) : null
      }
      toolbarSlot={props.toolbarSlot}
    >
      {hasSelection &&
        props.headerSlot &&
        createPortal(
          <PropositionsBulkActions
            onClose={clearSelection}
            onDeselect={deselect}
            selectedPropositions={selectedPropositions}
          />,
          props.headerSlot,
        )}

      {!hasSelection && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <AffectationVersionStatusBadge sessionId={sessionId} />
            <PropositionsStatusBadges />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts?.total !== 0 && (
              <PropositionsExportButton
                disabled={exportAsExcel.isPending}
                onExport={() => exportAsExcel.mutate({ sessionId }, { onError: onExportFailure })}
              />
            )}
            <PropositionsAutoAffectationButton />
            <PropositionsPublishButton />
          </div>
        </div>
      )}

      {props.children}
    </SessionPropositionsTable>
  );
}

export function SgSessionPropositionsTable(
  props: PropsWithChildren<{
    canManage?: boolean;
    filtersSlot?: Element | null;
    formation: FormationEnum;
    headerSlot?: Element | null;
    onSelectingChange?: (isSelecting: boolean) => void;
    outcomes: readonly SessionOutcome[];
    scrollsWithPage?: boolean;
    sessionId: string;
    toolbarSlot?: Element | null;
  }>,
) {
  return (
    <PropositionsTableProvider {...props}>
      <SgSessionPropositionsTableInner
        filtersSlot={props.filtersSlot}
        headerSlot={props.headerSlot}
        onSelectingChange={props.onSelectingChange}
        scrollsWithPage={props.scrollsWithPage}
        toolbarSlot={props.toolbarSlot}
      >
        {props.children}
      </SgSessionPropositionsTableInner>
    </PropositionsTableProvider>
  );
}
