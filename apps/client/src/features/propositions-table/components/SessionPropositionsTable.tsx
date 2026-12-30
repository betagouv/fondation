import type { Table } from '@tanstack/react-table';
import clsx from 'clsx';
import { type PropsWithChildren, type ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';

import { usePropositionsTable } from '../context/propositions-table.context';
import type { SessionPropositionsTableState } from '../hooks/useSessionPropositionsTable';
import { ObservationsModalProvider } from '@/features/observations/context/ObservationsModalProvider';
import { AddPropositionAttachmentModalProvider } from '@/features/transparence/components/proposition-attachments/context/AddPropositionAttachmentModalProvider';
import { DataTable, DataTableFilters } from '@/shared/ui/data-table';
import { SearchInput } from '@/shared/ui/search-input';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { MagistratSidePanel } from './cells/magistrat-side-panel/components/MagistratSidePanel';
import { useSidePanel } from './cells/magistrat-side-panel/context/side-panel.context';
import { SidePanelProvider } from './cells/magistrat-side-panel/context/SidePanelProvider';
import { useJustClosedProposition } from './cells/magistrat-side-panel/hooks/use-just-closed-proposition/use-just-closed-proposition.hook';
import { useOutOfListProposition } from './cells/magistrat-side-panel/hooks/use-out-of-list-proposition/use-out-of-list-proposition.hook';
import { PropositionOutcomeCommentModalProvider } from './cells/proposition-outcome/PropositionOutcomeCommentModalProvider';
import { PropositionTargetPosteProvider } from './cells/targeted-poste/PropositionTargetPosteProvider';

function SessionPropositionsDataTable(props: {
  emptyLabel: string;
  isLoading: boolean;
  narrowsBesideSidePanel?: boolean;
  onEndReached: () => void;
  scrollsWithPage?: boolean;
  table: Table<SessionProposition>;
}) {
  const { activeId } = useSidePanel();
  const justClosedId = useJustClosedProposition(activeId);
  const intl = useIntl();
  const isEmpty = !props.isLoading && props.table.getRowModel().rows.length === 0;

  // a fade rather than a width transition: rows rewrapping at every frame of it would shake the table
  const narrowed = useRef<HTMLDivElement>(null);
  const isNarrow = !!activeId;
  const wasNarrow = useRef(isNarrow);
  useLayoutEffect(() => {
    if (wasNarrow.current === isNarrow) return;
    wasNarrow.current = isNarrow;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    narrowed.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
  }, [isNarrow]);

  const table = (
    <DataTable
      ariaLabel={intl.formatMessage({ defaultMessage: 'Dossiers de la session' })}
      className={clsx(!props.scrollsWithPage && !isEmpty && 'max-h-screen')}
      emptyLabel={
        props.isLoading ? intl.formatMessage({ defaultMessage: 'Chargement...' }) : props.emptyLabel
      }
      fluid
      isLoading={props.isLoading}
      onEndReached={props.onEndReached}
      revealedRowId={activeId}
      rowTint={(row) =>
        row.id === (activeId ?? justClosedId) ? 'bg-(--background-alt-blue-france)' : undefined
      }
      scrollsWithPage={props.scrollsWithPage}
      table={props.table}
      visibleRows={props.scrollsWithPage ? undefined : 10}
    />
  );

  if (!props.narrowsBesideSidePanel) return table;

  return (
    <div className={clsx('w-full', activeId && 'md:w-[52%]')} ref={narrowed}>
      {table}
    </div>
  );
}

export function SessionPropositionsTable(
  props: PropsWithChildren<{
    emptyLabel?: string;
    filtersEnd?: ReactNode;
    filtersSlot?: Element | null;
    isSelecting?: boolean;
    narrowsBesideSidePanel?: boolean;
    propositionsTable: SessionPropositionsTableState;
    scrollsWithPage?: boolean;
    summary?: ReactNode;
    toolbarSlot?: Element | null;
  }>,
) {
  const intl = useIntl();
  const { sessionId } = usePropositionsTable();
  const { propositionsTable } = props;

  const outOfList = useOutOfListProposition({
    fetchNextPage: propositionsTable.fetchNextPage,
    isFiltered: propositionsTable.isFiltered,
    isListPending: propositionsTable.isLoading,
    propositions: propositionsTable.propositions,
    sessionId,
  });

  /** a running selection reshapes the bar anyway, so the toolbar no longer holds the room of a badge row */
  const toolbar = (
    <div className={clsx('flex flex-col justify-center', { 'min-h-10': !props.isSelecting })}>
      {props.summary}
      {props.children}
    </div>
  );

  const filters = (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <DataTableFilters table={propositionsTable.table} />
        {props.filtersEnd}
      </div>
      <SearchInput
        className="w-72"
        onChange={propositionsTable.onSearchChange}
        onClear={propositionsTable.clearSearch}
        placeholder={intl.formatMessage({ defaultMessage: 'Rechercher un magistrat' })}
        value={propositionsTable.search}
      />
    </div>
  );

  return (
    <ObservationsModalProvider>
      <SidePanelProvider
        isFetching={propositionsTable.isFetching}
        isResolvingOutOfListProposition={outOfList.isResolving}
        onEndReached={propositionsTable.fetchNextPage}
        outOfListProposition={outOfList.proposition}
        propositions={propositionsTable.propositions}
        totalCount={propositionsTable.totalCount}
      >
        <PropositionOutcomeCommentModalProvider>
          <PropositionTargetPosteProvider sessionId={sessionId}>
            <AddPropositionAttachmentModalProvider>
              <MagistratSidePanel sessionId={sessionId} />
              <div className="flex flex-col gap-y-4">
                {props.filtersSlot ? createPortal(filters, props.filtersSlot) : filters}

                {props.toolbarSlot ? createPortal(toolbar, props.toolbarSlot) : toolbar}

                <SessionPropositionsDataTable
                  emptyLabel={
                    props.emptyLabel ??
                    intl.formatMessage({
                      defaultMessage: 'Aucun résultat ne correspond aux valeurs filtrées',
                    })
                  }
                  isLoading={propositionsTable.isLoading}
                  narrowsBesideSidePanel={props.narrowsBesideSidePanel}
                  onEndReached={propositionsTable.fetchNextPage}
                  scrollsWithPage={props.scrollsWithPage}
                  table={propositionsTable.table}
                />
              </div>
            </AddPropositionAttachmentModalProvider>
          </PropositionTargetPosteProvider>
        </PropositionOutcomeCommentModalProvider>
      </SidePanelProvider>
    </ObservationsModalProvider>
  );
}
