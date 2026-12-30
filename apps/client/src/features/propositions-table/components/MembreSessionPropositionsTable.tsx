import { createColumnHelper } from '@tanstack/react-table';
import { useQueryState } from 'nuqs';
import { useMemo, type PropsWithChildren, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useMembreRapports } from '../context/membre-rapports.context';
import { MembreRapportsProvider } from '../context/MembreRapportsProvider';
import { type SessionOutcome, usePropositionsTable } from '../context/propositions-table.context';
import { PropositionsTableProvider } from '../context/PropositionsTableProvider';
import { useSessionPropositionsFilters } from '../hooks/useSessionPropositionsFilters';
import { useSessionPropositionsTable } from '../hooks/useSessionPropositionsTable';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { TotalBadge } from '@/shared/ui/total-badge';
import { SIDE_PANEL_PROPOSITION_PARAM } from '@/utils/route-path.utils';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { SidePanelTrigger } from './cells/magistrat-side-panel/components/SidePanelTrigger';
import { MembreRapportStateCell } from './cells/MembreRapportStateCell';
import { ObservantsCell } from './cells/ObservantsCell';
import { PropositionOutcome } from './cells/proposition-outcome/PropositionOutcome';
import { RapporteursCell } from './cells/rapporteurs/RapporteursCell';
import { PropositionTargetPosteCell } from './cells/targeted-poste/PropositionTargetPosteCell';
import { SessionPropositionsTable } from './SessionPropositionsTable';

const h = createColumnHelper<SessionProposition>();

const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = {
  observants: false,
  outcome: false,
  priorities: false,
  state: false,
};

function useMembreSessionPropositionsColumns() {
  const { formatMessage } = useIntl();
  const filters = useSessionPropositionsFilters();

  return useMemo(
    () => [
      h.accessor('content.numeroDeProposition', {
        id: 'propositionNumber',
        cell: ({ cell }) => cell.getValue(),
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'N°' }),
        size: 42,
        sortDescFirst: true,
      }),

      h.accessor('rapporteurs', {
        cell: ({ row }) => <RapporteursCell proposition={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        meta: { filters: filters.rapporteurs },
        size: 130,
      }),

      h.accessor('content.nomMagistrat', {
        id: 'name',
        cell: ({ row }) => <SidePanelTrigger proposition={row.original} />,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        size: 250,
      }),

      h.accessor('content.posteCible', {
        id: 'targetedGrade',
        cell: ({ row }) => <PropositionTargetPosteCell proposition={row.original} />,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        size: 240,
        sortDescFirst: true,
      }),

      h.accessor('content.observants', {
        id: 'observants',
        cell: ({ row }) => <ObservantsCell proposition={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Observant(s)' }),
        size: 170,
      }),

      h.accessor('priorities', {
        id: 'priorities',
        cell: ({ row }) => <PriorityBadgeList priorities={row.original.priorities} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Priorité(s)' }),
        meta: { filters: filters.priorities },
        size: 110,
      }),

      h.display({
        id: 'state',
        cell: ({ row }) => <MembreRapportStateCell propositionId={row.original.id} />,
        header: formatMessage({ defaultMessage: 'Statut' }),
        size: 120,
      }),

      h.accessor('content.outcome', {
        id: 'outcome',
        cell: ({ row }) => <PropositionOutcome proposition={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Issue' }),
        meta: { filters: filters.outcomes },
        size: 80,
      }),
    ],
    [filters, formatMessage],
  );
}

function MembreSessionPropositionsTableInner(
  props: PropsWithChildren<{
    filtersEnd?: ReactNode;
    filtersSlot?: Element | null;
    scrollsWithPage?: boolean;
    toolbarSlot?: Element | null;
  }>,
) {
  const { sessionId } = usePropositionsTable();
  const [openedProposition] = useQueryState(SIDE_PANEL_PROPOSITION_PARAM);
  const columns = useMembreSessionPropositionsColumns();
  const propositionsTable = useSessionPropositionsTable({
    columns,
    columnVisibility: openedProposition ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL : undefined,
    sessionId,
  });
  const membreRapports = useMembreRapports();

  return (
    <SessionPropositionsTable
      filtersEnd={props.filtersEnd}
      filtersSlot={props.filtersSlot}
      narrowsBesideSidePanel
      propositionsTable={propositionsTable}
      scrollsWithPage={props.scrollsWithPage}
      summary={
        <div className="flex items-center gap-6">
          <TotalBadge value={propositionsTable.totalCount}>
            <FormattedMessage defaultMessage="Total" />
          </TotalBadge>
          <TotalBadge value={membreRapports.assignedPropositionsCount}>
            <FormattedMessage defaultMessage="Mes dossiers" />
          </TotalBadge>
        </div>
      }
      toolbarSlot={props.toolbarSlot}
    >
      {props.children}
    </SessionPropositionsTable>
  );
}

export function MembreSessionPropositionsTable(
  props: PropsWithChildren<{
    filtersEnd?: ReactNode;
    filtersSlot?: Element | null;
    formation: FormationEnum;
    outcomes: readonly SessionOutcome[];
    scrollsWithPage?: boolean;
    sessionId: string;
    toolbarSlot?: Element | null;
  }>,
) {
  return (
    <PropositionsTableProvider {...props} canManage={false}>
      <MembreRapportsProvider>
        <MembreSessionPropositionsTableInner
          filtersEnd={props.filtersEnd}
          filtersSlot={props.filtersSlot}
          scrollsWithPage={props.scrollsWithPage}
          toolbarSlot={props.toolbarSlot}
        >
          {props.children}
        </MembreSessionPropositionsTableInner>
      </MembreRapportsProvider>
    </PropositionsTableProvider>
  );
}
