import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EditedPoste } from '../components/PosteVacancySidePanel';
import { type LoadedRows, useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { usePrefetchedPostePanels } from '@queries/veille-des-postes.queries';

import { useVeilleDesPostesSpace } from './useVeilleDesPostesSpace';

/**
 * the poste whose status or comment the side panel edits among the rows loaded: read again from them
 * once a change refreshed them or kept as it was once a filter left it out. toEdited must keep its identity:
 * the columns are built with open. While the form tells what it lacks to be saved the panel stays on its
 * poste
 */
export function useEditedPoste<Row>(
  rows: readonly Row[],
  toEdited: (row: Row) => EditedPoste,
  onToggle: (open: boolean) => void,
  loaded?: LoadedRows,
) {
  const [edited, setEdited] = useState<EditedPoste | null>(null);
  const [isLeaveBlocked, setLeaveBlocked] = useState(false);
  // read by open without changing its identity
  const isLeaveBlockedRef = useRef(isLeaveBlocked);
  isLeaveBlockedRef.current = isLeaveBlocked;
  const leave = useCallback((poste: EditedPoste | null) => {
    if (!isLeaveBlockedRef.current) setEdited(poste);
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
  usePrefetchedPostePanels(
    // a membre has no way to the neighbours from the panel
    (canEdit ? navigation.neighbours : []).map((poste) => ({
      commented: poste.commented,
      magistratId: poste.magistrat?.id ?? null,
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

const idOf = (poste: EditedPoste) => poste.id;
