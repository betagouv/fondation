import { createColumnHelper } from '@tanstack/react-table';
import { useQueryState } from 'nuqs';
import { useMemo, type PropsWithChildren, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useNominationFilesTable, type SessionOutcome } from '../context/files-table.context';
import { useMembreRapports } from '../context/membre-rapports.context';
import { MembreRapportsProvider } from '../context/MembreRapportsProvider';
import { NominationFilesTableProvider } from '../context/NominationFilesTableProvider';
import { useSessionFilesFilters } from '../hooks/useSessionFilesFilters';
import { useSessionFilesTable } from '../hooks/useSessionFilesTable';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { TotalBadge } from '@/shared/ui/total-badge';
import { SIDE_PANEL_DOSSIER_PARAM } from '@/utils/route-path.utils';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

import { SidePanelTrigger } from './cells/magistrat-side-panel/components/SidePanelTrigger';
import { MembreRapportStateCell } from './cells/MembreRapportStateCell';
import { NominationFileOutcome } from './cells/nomination-file-outcome/NominationFileOutcome';
import { ObservantsCell } from './cells/ObservantsCell';
import { RapporteursCell } from './cells/rapporteurs/RapporteursCell';
import { NominationFileTargetPositionCell } from './cells/targeted-position/NominationFileTargetPositionCell';
import { SessionFilesTable } from './SessionFilesTable';

const h = createColumnHelper<SessionNominationFile>();

const COLUMNS_HIDDEN_BESIDE_SIDE_PANEL = {
  observants: false,
  outcome: false,
  priorities: false,
  state: false,
};

function useMembreSessionFilesColumns() {
  const { formatMessage } = useIntl();
  const filters = useSessionFilesFilters();

  return useMemo(
    () => [
      h.accessor('content.numeroDeDossier', {
        id: 'fileNumber',
        cell: ({ cell }) => cell.getValue(),
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'N°' }),
        size: 42,
        sortDescFirst: true,
      }),

      h.accessor('rapporteurs', {
        cell: ({ row }) => <RapporteursCell dossier={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        meta: { filters: filters.rapporteurs },
        size: 130,
      }),

      h.accessor('content.nomMagistrat', {
        id: 'name',
        cell: ({ row }) => <SidePanelTrigger nominationFile={row.original} />,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        size: 250,
      }),

      h.accessor('content.posteCible', {
        id: 'targetedGrade',
        cell: ({ row }) => <NominationFileTargetPositionCell nominationFile={row.original} />,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        size: 240,
        sortDescFirst: true,
      }),

      h.accessor('content.observants', {
        id: 'observants',
        cell: ({ row }) => <ObservantsCell nominationFile={row.original} />,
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
        cell: ({ row }) => <MembreRapportStateCell nominationFileId={row.original.id} />,
        header: formatMessage({ defaultMessage: 'Statut' }),
        size: 120,
      }),

      h.accessor('content.outcome', {
        id: 'outcome',
        cell: ({ row }) => <NominationFileOutcome nominationFile={row.original} />,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Issue' }),
        meta: { filters: filters.outcomes },
        size: 80,
      }),
    ],
    [filters, formatMessage],
  );
}

function MembreSessionFilesTableInner(
  props: PropsWithChildren<{
    filtersEnd?: ReactNode;
    filtersSlot?: Element | null;
    scrollsWithPage?: boolean;
    toolbarSlot?: Element | null;
  }>,
) {
  const { sessionId } = useNominationFilesTable();
  const [openedDossier] = useQueryState(SIDE_PANEL_DOSSIER_PARAM);
  const columns = useMembreSessionFilesColumns();
  const filesTable = useSessionFilesTable({
    columns,
    columnVisibility: openedDossier ? COLUMNS_HIDDEN_BESIDE_SIDE_PANEL : undefined,
    sessionId,
  });
  const membreRapports = useMembreRapports();

  return (
    <SessionFilesTable
      filesTable={filesTable}
      filtersEnd={props.filtersEnd}
      filtersSlot={props.filtersSlot}
      narrowsBesideSidePanel
      scrollsWithPage={props.scrollsWithPage}
      summary={
        <div className="flex items-center gap-6">
          <TotalBadge value={filesTable.totalCount}>
            <FormattedMessage defaultMessage="Total" />
          </TotalBadge>
          <TotalBadge value={membreRapports.assignedFilesCount}>
            <FormattedMessage defaultMessage="Mes dossiers" />
          </TotalBadge>
        </div>
      }
      toolbarSlot={props.toolbarSlot}
    >
      {props.children}
    </SessionFilesTable>
  );
}

export function MembreSessionFilesTable(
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
    <NominationFilesTableProvider {...props} canManage={false}>
      <MembreRapportsProvider>
        <MembreSessionFilesTableInner
          filtersEnd={props.filtersEnd}
          filtersSlot={props.filtersSlot}
          scrollsWithPage={props.scrollsWithPage}
          toolbarSlot={props.toolbarSlot}
        >
          {props.children}
        </MembreSessionFilesTableInner>
      </MembreRapportsProvider>
    </NominationFilesTableProvider>
  );
}
