import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EditedPoste } from '../components/VacancePosteSidePanel';
import { type LoadedRows, useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { usePrefetchedPostePanels } from '@queries/veille-des-postes.queries';

import { useVeilleDesPostesSpace } from './useVeilleDesPostesSpace';

/**
 * read again from the rows loaded once a change refreshed them, or kept as it was once a filter left it out. The
 * panel stays on its magistrat until it is left, even if a successor takes their row: what is shown and typed was
 * meant for them
 *
 * @warning toEdited must keep its identity: the columns are built with open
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
  const row = editable[navigation.index];
  // a vacant juridiction has no magistrat to stay on
  if (edited && !edited.magistrat && row?.magistrat) setEdited(row);

  const { canEdit } = useVeilleDesPostesSpace();
  usePrefetchedPostePanels(
    // a membre has no way to the neighbours from the panel
    (canEdit ? navigation.neighbours : []).map(({ commented, magistrat }) => ({
      commented,
      vacance: magistrat && { magistratId: magistrat.id, posteId: magistrat.posteId },
    })),
  );

  return {
    close: useCallback(() => leave(null), [leave]),
    /** closes even on something being typed: the poste it was meant for is gone */
    discard: useCallback(() => {
      setLeaveBlocked(false);
      setEdited(null);
    }, []),
    edited: row && edited && isSameMagistrat(row, edited) ? row : edited,
    isLeaveBlocked,
    next: navigation.next,
    open: useCallback((opened: Row) => leave(toEdited(opened)), [leave, toEdited]),
    previous: navigation.previous,
    setLeaveBlocked,
  };
}

const idOf = (poste: EditedPoste) => poste.id;

function isSameMagistrat(poste: EditedPoste, other: EditedPoste): boolean {
  return poste.magistrat?.id === other.magistrat?.id && poste.magistrat?.posteId === other.magistrat?.posteId;
}
