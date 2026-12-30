import { createColumnHelper, type CellContext } from '@tanstack/react-table';
import { useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { PropositionsExportButton } from '@/features/propositions-table/components/PropositionsExportButton';
import { SessionPropositionsTable } from '@/features/propositions-table/components/SessionPropositionsTable';
import {
  usePropositionsTable,
  type SessionOutcome,
} from '@/features/propositions-table/context/propositions-table.context';
import { PropositionsTableProvider } from '@/features/propositions-table/context/PropositionsTableProvider';
import { useExportFailure } from '@/features/propositions-table/hooks/useExportFailure';
import { useSessionPropositionsFilters } from '@/features/propositions-table/hooks/useSessionPropositionsFilters';
import { useSessionPropositionsTable } from '@/features/propositions-table/hooks/useSessionPropositionsTable';
import { GradeAndPoste } from '@/shared/components/GradeAndPoste';
import { RapporteurTagList } from '@/shared/components/rapporteur-tag';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { rowCell } from '@/shared/ui/data-table';
import { TotalBadge } from '@/shared/ui/total-badge';
import {
  useListMissingEvaluationsAsExcelMutation,
  usePropositionsStatusCountsQuery,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

import { MissingEvaluationCommentCell, MissingEvaluationCommentProvider } from './MissingEvaluationComment';
import { MissingEvaluationDoneButton } from './MissingEvaluationDoneButton';

const h = createColumnHelper<SessionProposition>();

const propositionNumberCell = rowCell<SessionProposition>(
  (proposition) => proposition.content.numeroDeProposition,
);

const magistratCell = rowCell<SessionProposition>((proposition) => (
  <div className="flex flex-col items-start gap-y-0.5">
    <span className="font-medium text-(--text-default-grey)">{proposition.content.nomMagistrat}</span>
    <span className="text-xs leading-5">
      <GradeAndPoste
        boldGrade={false}
        grade={proposition.content.grade}
        poste={proposition.content.posteActuel}
      />
    </span>
  </div>
));

const posteCibleCell = rowCell<SessionProposition>((proposition) => (
  <GradeAndPoste
    boldGrade={false}
    grade={proposition.content.gradeCible}
    poste={proposition.content.posteCible}
  />
));
const rapporteursCell = rowCell<SessionProposition>((proposition) => (
  <RapporteurTagList rapporteurs={proposition.rapporteurs} />
));
const commentCell = rowCell<SessionProposition>((proposition) => (
  <MissingEvaluationCommentCell
    comment={proposition.missingEvaluationComment}
    disabled={!proposition.canUpdate}
    magistrat={proposition.content.nomMagistrat}
    propositionId={proposition.id}
  />
));

function EvaluationStatusCell(props: CellContext<SessionProposition, unknown>) {
  const { sessionId } = usePropositionsTable();
  const proposition = props.row.original;

  return (
    <MissingEvaluationDoneButton
      disabled={!proposition.canUpdate}
      magistrat={proposition.content.nomMagistrat}
      propositionId={proposition.id}
      sessionId={sessionId}
    />
  );
}

function useMissingEvaluationsColumns() {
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
      }),

      h.accessor('content.nomMagistrat', {
        id: 'name',
        cell: magistratCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        size: 250,
      }),

      h.accessor('content.posteCible', {
        id: 'targetedPoste',
        cell: posteCibleCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        size: 240,
      }),

      h.accessor('rapporteurs', {
        cell: rapporteursCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        meta: { filters: filters.rapporteurs },
        size: 150,
      }),

      h.accessor('missingEvaluationComment', {
        cell: commentCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Commentaire' }),
        size: 260,
      }),

      h.display({
        id: 'status',
        cell: EvaluationStatusCell,
        header: formatMessage({ defaultMessage: 'Statut de l’évaluation' }),
        size: 200,
      }),
    ],
    [filters, formatMessage],
  );
}

function MissingEvaluationsTableInner(props: {
  filtersSlot: Element | null;
  scrollsWithPage?: boolean;
  sessionId: string;
  toolbarSlot: Element | null;
}) {
  const { formatMessage } = useIntl();
  const columns = useMissingEvaluationsColumns();
  const exportAsExcel = useListMissingEvaluationsAsExcelMutation();
  const onExportFailure = useExportFailure();
  const { data: counts } = usePropositionsStatusCountsQuery({ sessionId: props.sessionId });
  const propositionsTable = useSessionPropositionsTable({
    columns,
    restrictTo: { missingEvaluation: true },
    sessionId: props.sessionId,
  });

  return (
    <SessionPropositionsTable
      emptyLabel={formatMessage({ defaultMessage: 'Aucune évaluation manquante' })}
      filtersSlot={props.filtersSlot}
      propositionsTable={propositionsTable}
      scrollsWithPage={props.scrollsWithPage}
      summary={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <TotalBadge value={counts?.missingEvaluation ?? 0}>
              <FormattedMessage defaultMessage="Total" />
            </TotalBadge>
            <TotalBadge value={counts?.missingEvaluationWithComment ?? 0}>
              <FormattedMessage
                defaultMessage="{count, plural, one {Commentaire} other {Commentaires}}"
                values={{ count: counts?.missingEvaluationWithComment ?? 0 }}
              />
            </TotalBadge>
          </div>

          {counts?.missingEvaluation !== 0 && (
            <PropositionsExportButton
              disabled={exportAsExcel.isPending}
              onExport={() =>
                exportAsExcel.mutate({ sessionId: props.sessionId }, { onError: onExportFailure })
              }
            />
          )}
        </div>
      }
      toolbarSlot={props.toolbarSlot}
    />
  );
}

export function MissingEvaluationsTable(props: {
  canManage: boolean;
  filtersSlot: Element | null;
  formation: FormationEnum;
  outcomes: readonly SessionOutcome[];
  scrollsWithPage?: boolean;
  sessionId: string;
  toolbarSlot: Element | null;
}) {
  return (
    <PropositionsTableProvider
      canManage={props.canManage}
      formation={props.formation}
      outcomes={props.outcomes}
      sessionId={props.sessionId}
    >
      <MissingEvaluationCommentProvider sessionId={props.sessionId}>
        <MissingEvaluationsTableInner
          filtersSlot={props.filtersSlot}
          scrollsWithPage={props.scrollsWithPage}
          sessionId={props.sessionId}
          toolbarSlot={props.toolbarSlot}
        />
      </MissingEvaluationCommentProvider>
    </PropositionsTableProvider>
  );
}
