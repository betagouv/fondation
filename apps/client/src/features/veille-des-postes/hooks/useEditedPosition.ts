import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EditedPosition } from '../components/PositionVacancySidePanel';
import { type LoadedRows, useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { usePrefetchedPositionPanels } from '@queries/veille-des-postes.queries';

import { useVeilleDesPostesSpace } from './useVeilleDesPostesSpace';

/**
 * the position whose status or comment the side panel edits among the rows loaded: read again from them
 * once a change refreshed them or kept as it was once a filter left it out. toEdited must keep its identity:
 * the columns are built with open. While the form tells what it lacks to be saved the panel stays on its
 * position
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
    edited: editable[navigation.index] ?? edited,
    isLeaveBlocked,
    next: navigation.next,
    open: useCallback((row: Row) => leave(toEdited(row)), [leave, toEdited]),
    previous: navigation.previous,
    setLeaveBlocked,
  };
}

const idOf = (position: EditedPosition) => position.id;
