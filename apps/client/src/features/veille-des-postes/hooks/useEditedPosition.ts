import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EditedPosition } from '../components/PositionVacancySidePanel';
import { type LoadedRows, useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { usePrefetchedPositionPanels } from '@queries/veille-des-postes.queries';

import { useVeilleDesPostesSpace } from './useVeilleDesPostesSpace';

/**
 * the position whose status or comment the side panel edits among the rows loaded: read again from them
 * once a change refreshed them or kept as it was once a filter left it out. toEdited must keep its identity:
 * the columns are built with open. While the form tells what it lacks to be saved the panel stays on its
 * position, and on its magistrat even if a successor takes their row
 */
export function useEditedPosition<Row>(
  rows: readonly Row[],
  toEdited: (row: Row) => EditedPosition,
  onToggle: (open: boolean) => void,
  loaded?: LoadedRows,
) {
  const [edited, setEdited] = useState<EditedPosition | null>(null);
  const [isLeaveBlocked, setLeaveBlocked] = useState(false);
  // read by open without changing its identity
  const isLeaveBlockedRef = useRef(isLeaveBlocked);
  isLeaveBlockedRef.current = isLeaveBlocked;
  const leave = useCallback((position: EditedPosition | null) => {
    if (!isLeaveBlockedRef.current) setEdited(position);
  }, []);
  const isOpen = edited !== null;
  useEffect(() => {
    onToggle(isOpen);
    return () => onToggle(false);
  }, [isOpen, onToggle]);
  const editable = useMemo(() => rows.map(toEdited), [rows, toEdited]);
  const navigation = useRowNavigation({
    activeId: edited?.id ?? null,
    idOf,
    loaded,
    onMove: leave,
    rows: editable,
  });
  // the row of a court goes to the successor of its magistrat: what is being typed was meant for the latter
  const row = editable[navigation.index];
  const shown = row && !(isLeaveBlocked && edited && !isSameHolder(row, edited)) ? row : edited;
  const shownRef = useRef(shown);
  shownRef.current = shown;

  const { canEdit } = useVeilleDesPostesSpace();
  usePrefetchedPositionPanels(
    // a member has no way to the neighbours from the panel
    (canEdit ? navigation.neighbours : []).map(({ commented, magistrat }) => ({
      commented,
      vacancy: magistrat && { magistratId: magistrat.id, positionId: magistrat.positionId },
    })),
  );

  return {
    close: useCallback(() => leave(null), [leave]),
    /** closes even on something being typed: the position it was meant for is gone */
    discard: useCallback(() => {
      setLeaveBlocked(false);
      setEdited(null);
    }, []),
    edited: shown,
    isLeaveBlocked,
    next: navigation.next,
    open: useCallback((row: Row) => leave(toEdited(row)), [leave, toEdited]),
    previous: navigation.previous,
    setLeaveBlocked: useCallback((isBlocked: boolean) => {
      // the one opened may have changed magistrat or position since
      if (isBlocked) setEdited(shownRef.current);
      setLeaveBlocked(isBlocked);
    }, []),
  };
}

const idOf = (position: EditedPosition) => position.id;

function isSameHolder(position: EditedPosition, other: EditedPosition): boolean {
  return (
    position.magistrat?.id === other.magistrat?.id &&
    position.magistrat?.positionId === other.magistrat?.positionId
  );
}
