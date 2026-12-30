import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import {
  createColumnHelper,
  type HeaderContext,
  type Row,
  type RowSelectionState,
} from '@tanstack/react-table';
import clsx from 'clsx';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FormattedMessage, useIntl } from 'react-intl';

import { NominationFileOutcome } from '@/features/nomination-files-table/components/cells/nomination-file-outcome/NominationFileOutcome';
import { NominationFileStatusCell } from '@/features/nomination-files-table/components/cells/NominationFileStatusCell';
import { RapporteursCell } from '@/features/nomination-files-table/components/cells/rapporteurs/RapporteursCell';
import type { SessionOutcome } from '@/features/nomination-files-table/context/files-table.context';
import { NominationFilesTableProvider } from '@/features/nomination-files-table/context/NominationFilesTableProvider';
import { useSessionFilesFilters } from '@/features/nomination-files-table/hooks/useSessionFilesFilters';
import { useSessionFilesTable } from '@/features/nomination-files-table/hooks/useSessionFilesTable';
import { GradeAndPoste } from '@/shared/components/GradeAndPoste';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { Checkbox, DataTable, DataTableFilters, rowCell, useSelectionColumn } from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import { useToasts } from '@/shared/ui/toast';
import { Tooltip } from '@/shared/ui/tooltip';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';
import { useFindOrdreDuJourPropositionsQuery } from '@queries/ordre-du-jour.queries';

const h = createColumnHelper<SessionNominationFile>();

const propositionNumberCell = rowCell<SessionNominationFile>(
  (proposition) => proposition.content.numeroDeDossier,
);
const magistratCell = rowCell<SessionNominationFile>((proposition) => (
  <div className="flex flex-col items-start gap-y-0.5">
    <span className="text-left leading-4">{proposition.content.nomMagistrat}</span>
    {proposition.content.posteActuel ? (
      <span className="text-xs leading-5">
        <GradeAndPoste grade={proposition.content.grade} poste={proposition.content.posteActuel} />
      </span>
    ) : null}
  </div>
));
const posteCibleCell = rowCell<SessionNominationFile>((proposition) => (
  <span className="leading-6">
    <GradeAndPoste grade={proposition.content.gradeCible} poste={proposition.content.posteCible} />
  </span>
));
const prioritiesCell = rowCell<SessionNominationFile>((proposition) => (
  <PriorityBadgeList priorities={proposition.priorities} />
));
const rapporteursCell = rowCell<SessionNominationFile>((proposition) => (
  <RapporteursCell dossier={proposition} />
));
const outcomeCell = rowCell<SessionNominationFile>((proposition) => (
  <NominationFileOutcome nominationFile={proposition} />
));
const statusCell = rowCell<SessionNominationFile>((proposition) => (
  <NominationFileStatusCell status={proposition.content.status} />
));

function useOrdreDuJourPropositionsColumns() {
  const { formatMessage } = useIntl();
  const filters = useSessionFilesFilters();

  return useMemo(
    () => [
      h.accessor('content.numeroDeDossier', {
        cell: propositionNumberCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'N°' }),
        id: 'fileNumber',
        size: 42,
        sortDescFirst: true,
      }),

      h.accessor('content.nomMagistrat', {
        cell: magistratCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Magistrat' }),
        id: 'name',
        size: 250,
      }),

      h.accessor('content.posteCible', {
        cell: posteCibleCell,
        enableSorting: true,
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        id: 'targetedGrade',
        size: 240,
        sortDescFirst: true,
      }),

      h.accessor('priorities', {
        cell: prioritiesCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Priorité(s)' }),
        meta: { filters: filters.priorities },
        size: 110,
      }),

      h.accessor('rapporteurs', {
        cell: rapporteursCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        meta: { filters: filters.rapporteurs },
        size: 130,
      }),

      h.accessor('content.outcome', {
        cell: outcomeCell,
        enableSorting: false,
        header: formatMessage({ defaultMessage: 'Issue' }),
        meta: { filters: filters.outcomes },
        size: 80,
      }),

      h.accessor('content.status', {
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

interface OrdreDuJourPropositionsSelectionTableProps {
  actionsSlot?: Element | null;
  cancelLabel?: ReactNode;
  className?: string;
  defaultSelectedPropositionIds?: readonly string[] | null;
  isSubmitting?: boolean;
  onCancel(): void;
  onSubmit(propositionIds: readonly string[]): void;
  renderSubmitLabel: (count: number) => ReactNode;
  scrollsWithPage?: boolean;
  sessionId: string;
}

function useFiltersHeight(filters: HTMLElement | null) {
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    if (!filters) return;

    const measure = () => setHeight(filters.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(filters);

    return () => observer.disconnect();
  }, [filters]);

  return height;
}

function OrdreDuJourPropositionsSelectionTableInner(props: OrdreDuJourPropositionsSelectionTableProps) {
  const { formatList, formatMessage } = useIntl();
  const [pinnedFilters, setPinnedFilters] = useState<HTMLDivElement | null>(null);
  const filtersHeight = useFiltersHeight(props.scrollsWithPage ? pinnedFilters : null);
  const { data: ordreDuJourPropositions, isError } = useFindOrdreDuJourPropositionsQuery({
    sessionId: props.sessionId,
  });
  const propositionColumns = useOrdreDuJourPropositionsColumns();

  const [rowSelection, setRowSelection] = useState<RowSelectionState | null>(null);

  const toasts = useToasts();
  const hasWarnedAboutError = useRef(false);
  useEffect(() => {
    if (!isError) {
      hasWarnedAboutError.current = false;
      return;
    }
    if (hasWarnedAboutError.current) return;

    hasWarnedAboutError.current = true;
    toasts.error({
      description: formatMessage({
        defaultMessage: "Rechargez la page avant de sélectionner des propositions pour l'ordre du jour.",
      }),
      title: formatMessage({
        defaultMessage: 'Impossible de savoir quelles propositions sont éligibles',
      }),
    });
  }, [formatMessage, isError, toasts]);

  const ineligibilityReasons = useMemo(
    () => new Map((ordreDuJourPropositions?.ineligible ?? []).map(({ id, reason }) => [id, reason])),
    [ordreDuJourPropositions],
  );

  const eligiblePropositionIds = useMemo(
    () =>
      ordreDuJourPropositions
        ? ordreDuJourPropositions.items.flatMap(({ id }) => (ineligibilityReasons.has(id) ? [] : [id]))
        : null,
    [ordreDuJourPropositions, ineligibilityReasons],
  );

  const defaultSelectedPropositionIds = props.defaultSelectedPropositionIds;
  useEffect(() => {
    if (!eligiblePropositionIds) return;

    const eligible = new Set(eligiblePropositionIds);
    const selected = defaultSelectedPropositionIds?.filter((id) => eligible.has(id)) ?? [];

    setRowSelection((current) => current ?? Object.fromEntries(selected.map((id) => [id, true])));
  }, [defaultSelectedPropositionIds, eligiblePropositionIds]);

  useEffect(() => {
    if (!eligiblePropositionIds) return;

    const eligible = new Set(eligiblePropositionIds);
    setRowSelection((current) => {
      if (!current || Object.keys(current).every((id) => eligible.has(id))) return current;

      return Object.fromEntries(Object.entries(current).filter(([id]) => eligible.has(id)));
    });
  }, [eligiblePropositionIds]);

  const selectedPropositionIds = useMemo(
    () => Object.entries(rowSelection ?? {}).flatMap(([id, isSelected]) => (isSelected ? [id] : [])),
    [rowSelection],
  );

  const selectedWithoutRapporteur = useMemo(() => {
    const selected = new Set(selectedPropositionIds);
    return (ordreDuJourPropositions?.items ?? []).filter(
      ({ id, rapporteurs }) => selected.has(id) && rapporteurs.length === 0,
    );
  }, [ordreDuJourPropositions, selectedPropositionIds]);

  const canSelectRow = useCallback(
    (row: Row<SessionNominationFile>) =>
      !!ordreDuJourPropositions && !ineligibilityReasons.has(row.original.id),
    [ordreDuJourPropositions, ineligibilityReasons],
  );

  const lockedLabel = useCallback(
    (row: Row<SessionNominationFile>) => {
      if (!ordreDuJourPropositions) {
        return formatMessage({
          defaultMessage: "Les propositions éligibles à un ordre du jour n'ont pas pu être chargées",
        });
      }

      switch (ineligibilityReasons.get(row.original.id)) {
        case 'RESTITUE':
          return formatMessage({
            defaultMessage:
              'Cette proposition est déjà actée dans un ordre du jour restitué et avec une issue définitive',
          });
        case 'UNIDENTIFIED':
          return formatMessage({
            defaultMessage: "Le magistrat ou le poste de cette proposition n'est pas identifié",
          });
        default:
          return formatMessage({
            defaultMessage: 'Cette proposition ne peut pas figurer dans un ordre du jour',
          });
      }
    },
    [ordreDuJourPropositions, formatMessage, ineligibilityReasons],
  );

  const onRowSelectionChange = useCallback(
    (updater: RowSelectionState | ((old: RowSelectionState) => RowSelectionState)) =>
      setRowSelection((current) => (typeof updater === 'function' ? updater(current ?? {}) : updater)),
    [],
  );

  const hasAllEligible =
    !!eligiblePropositionIds &&
    eligiblePropositionIds.length > 0 &&
    eligiblePropositionIds.length === selectedPropositionIds.length;
  const toggleAllEligible = useCallback(() => {
    if (!eligiblePropositionIds) return;

    setRowSelection(hasAllEligible ? {} : Object.fromEntries(eligiblePropositionIds.map((id) => [id, true])));
  }, [eligiblePropositionIds, hasAllEligible]);

  const selectAllHeader = useCallback(
    ({ table }: HeaderContext<SessionNominationFile, unknown>) => {
      const { columnFilters, globalFilter } = table.getState();
      const isFiltered =
        !!globalFilter || columnFilters.some(({ value }) => Array.isArray(value) && value.length > 0);

      const label = isFiltered
        ? formatMessage({
            defaultMessage: 'Retirez les filtres pour sélectionner toutes les propositions éligibles',
          })
        : hasAllEligible
          ? formatMessage({ defaultMessage: 'Désélectionner toutes les propositions' })
          : formatMessage({ defaultMessage: 'Sélectionner toutes les propositions éligibles' });

      const checkbox = (
        <Checkbox
          checked={hasAllEligible}
          disabled={isFiltered || !eligiblePropositionIds}
          indeterminate={selectedPropositionIds.length > 0 && !hasAllEligible}
          label={label}
          onChange={toggleAllEligible}
        />
      );

      if (!isFiltered) return checkbox;

      return <Tooltip label={label}>{checkbox}</Tooltip>;
    },
    [eligiblePropositionIds, formatMessage, hasAllEligible, selectedPropositionIds.length, toggleAllEligible],
  );

  const selectionColumn = useSelectionColumn<SessionNominationFile>({
    header: selectAllHeader,
    lockedLabel,
  });

  const columns = useMemo(
    () => [selectionColumn, ...propositionColumns],
    [propositionColumns, selectionColumn],
  );
  const propositionsTable = useSessionFilesTable({
    canSelectRow,
    columns,
    onRowSelectionChange,
    rowSelection: rowSelection ?? {},
    sessionId: props.sessionId,
  });

  const isEmpty = !propositionsTable.isLoading && propositionsTable.table.getRowModel().rows.length === 0;

  const actions = (
    <ButtonsGroup
      alignment="right"
      buttons={[
        {
          children: props.cancelLabel ?? formatMessage({ defaultMessage: 'Annuler' }),
          onClick: props.onCancel,
          priority: 'secondary',
          type: 'button',
        },
        {
          children: props.renderSubmitLabel(selectedPropositionIds.length),
          className: clsx({ 'before:animate-spin': props.isSubmitting }),
          disabled: selectedPropositionIds.length === 0 || props.isSubmitting,
          iconId: (props.isSubmitting ? 'ri-loader-4-line' : undefined) as undefined,
          onClick: () => props.onSubmit(selectedPropositionIds),
          type: 'button',
        },
      ]}
      inlineLayoutWhen="always"
    />
  );

  return (
    <div
      className={clsx(
        'fr-pb-6v mx-[calc(50%-50vw)] flex grow flex-col bg-(--background-alt-grey) px-[calc(50vw-50%)]',
        props.className,
      )}
      style={
        props.scrollsWithPage
          ? ({
              '--fondation-table-header-top': `calc(var(--fondation-banner-height) + var(--fondation-pinned-bar-height) + var(--fondation-pinned-gap) + ${filtersHeight}px)`,
            } as CSSProperties)
          : undefined
      }
    >
      {props.actionsSlot && createPortal(actions, props.actionsSlot)}

      <div
        className={clsx('fr-pt-6v fr-pb-4v flex flex-col gap-y-4', {
          'sticky top-[calc(var(--fondation-banner-height)+var(--fondation-pinned-bar-height)+var(--fondation-pinned-gap))] z-3 bg-(--background-alt-grey)':
            props.scrollsWithPage,
        })}
        ref={setPinnedFilters}
      >
        <div className="flex items-center justify-between gap-4">
          <DataTableFilters table={propositionsTable.table} />
          <SearchInput
            className="w-72"
            onChange={propositionsTable.onSearchChange}
            onClear={propositionsTable.clearSearch}
            placeholder={formatMessage({ defaultMessage: 'Rechercher un magistrat' })}
            value={propositionsTable.search}
          />
        </div>

        <p aria-live="polite" className="fr-m-0 fr-mt-3v text-sm">
          {formatMessage(
            {
              defaultMessage: `{count, plural,
                =0 {Aucune proposition sélectionnée}
                one {1 proposition sélectionnée sur {total, number}}
                other {{count, number} propositions sélectionnées sur {total, number}}}`,
            },
            { count: selectedPropositionIds.length, total: propositionsTable.totalCount },
          )}
        </p>
        {selectedWithoutRapporteur.length > 0 && (
          <p className="fr-m-0 text-sm text-(--text-default-warning)">
            <span aria-hidden className="fr-icon-warning-line fr-icon--sm fr-mr-1w" />
            <FormattedMessage
              defaultMessage={`{count, plural,
                one {La proposition {propositions} n'a pas de rapporteur publié : elle s'affichera sans "au rapport de".}
                other {Les propositions {propositions} n'ont pas de rapporteur publié : elles s'afficheront sans "au rapport de".}}`}
              values={{
                count: selectedWithoutRapporteur.length,
                propositions: formatList(
                  selectedWithoutRapporteur.map(({ magistrat, number }) =>
                    formatMessage(
                      { defaultMessage: 'n° {number} ({name})' },
                      { name: magistrat.name, number },
                    ),
                  ),
                  { type: 'conjunction' },
                ),
              }}
            />
          </p>
        )}
      </div>

      <DataTable
        ariaLabel={formatMessage({ defaultMessage: "Propositions à inscrire à l'ordre du jour" })}
        className={clsx(!props.scrollsWithPage && !isEmpty && 'max-h-screen')}
        emptyLabel={
          propositionsTable.isLoading
            ? formatMessage({ defaultMessage: 'Chargement...' })
            : formatMessage({ defaultMessage: 'Aucun résultat ne correspond aux valeurs filtrées' })
        }
        fluid
        isLoading={propositionsTable.isLoading}
        onEndReached={propositionsTable.fetchNextPage}
        scrollsWithPage={props.scrollsWithPage}
        table={propositionsTable.table}
        visibleRows={props.scrollsWithPage ? undefined : 10}
      />
    </div>
  );
}

export function OrdreDuJourPropositionsSelectionTable(
  props: OrdreDuJourPropositionsSelectionTableProps & {
    formation: FormationEnum;
    outcomes: readonly SessionOutcome[];
  },
) {
  return (
    <NominationFilesTableProvider
      formation={props.formation}
      outcomes={props.outcomes}
      sessionId={props.sessionId}
    >
      <OrdreDuJourPropositionsSelectionTableInner {...props} />
    </NominationFilesTableProvider>
  );
}
