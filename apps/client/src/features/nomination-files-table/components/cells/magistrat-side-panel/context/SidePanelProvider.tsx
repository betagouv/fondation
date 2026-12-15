import { useQueryState } from 'nuqs';
import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { SIDE_PANEL_DOSSIER_PARAM } from '@/utils/route-path.utils';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

import { SidePanelContext, type SidePanelLeaveGuard } from './side-panel.context';

const idOf = (file: SessionNominationFile) => file.id;

export function SidePanelProvider(
  props: PropsWithChildren<{
    isFetching: boolean;
    isResolvingOutOfListFile?: boolean;
    nominationFiles: SessionNominationFile[];
    onEndReached: () => void;
    outOfListFile?: SessionNominationFile | null;
    totalCount: number;
  }>,
) {
  const { isFetching, nominationFiles, onEndReached, totalCount } = props;
  const { isResolvingOutOfListFile = false, outOfListFile = null } = props;

  const [activeId, setActiveId] = useQueryState(SIDE_PANEL_DOSSIER_PARAM);

  const leaveGuardsRef = useRef(new Set<SidePanelLeaveGuard>());
  const registerLeaveGuard = useCallback((guard: SidePanelLeaveGuard) => {
    leaveGuardsRef.current.add(guard);
    return () => {
      leaveGuardsRef.current.delete(guard);
    };
  }, []);
  const canLeave = useCallback(() => {
    // call every guard so each edited section surfaces its own warning
    let allowed = true;
    for (const guard of leaveGuardsRef.current) if (!guard()) allowed = false;
    return allowed;
  }, []);

  const [blockedKeys, setBlockedKeys] = useState<readonly string[]>([]);
  const setLeaveBlocked = useCallback((key: string, blocked: boolean) => {
    setBlockedKeys((keys) => {
      if (blocked === keys.includes(key)) return keys;
      return blocked ? [...keys, key] : keys.filter((current) => current !== key);
    });
  }, []);
  const isLeaveBlocked = blockedKeys.length > 0;

  const navigation = useRowNavigation({
    activeId,
    idOf,
    loaded: { isFetching, onEndReached, totalCount },
    onMove: useCallback((file: SessionNominationFile) => void setActiveId(file.id), [setActiveId]),
    rows: nominationFiles,
  });
  const { isLoadingNext } = navigation;
  const localIndex = navigation.index;
  const hasPrevious = !!navigation.previous;
  const hasNext = !!navigation.next;

  const hasResolvedFile = useRef(false);
  if (localIndex !== -1 || outOfListFile) hasResolvedFile.current = true;

  const open = useCallback(
    (id: string) => {
      if (!canLeave()) return;
      setActiveId(id);
    },
    [canLeave, setActiveId],
  );

  const close = useCallback(() => {
    if (!canLeave()) return;
    setActiveId(null);
  }, [canLeave, setActiveId]);

  const { next: moveToNext, previous: moveToPrevious } = navigation;
  const previous = useCallback(() => {
    if (canLeave()) moveToPrevious?.();
  }, [canLeave, moveToPrevious]);
  const next = useCallback(() => {
    if (canLeave()) moveToNext?.();
  }, [canLeave, moveToNext]);

  useEffect(() => {
    const isUnresolvableDeepLink =
      !hasResolvedFile.current && activeId && !isFetching && !isLoadingNext && !isResolvingOutOfListFile;
    if (isUnresolvableDeepLink) setActiveId(null);
  }, [activeId, isFetching, isLoadingNext, isResolvingOutOfListFile, setActiveId]);

  const value = useMemo(
    () => ({
      activeFile: localIndex === -1 ? outOfListFile : nominationFiles[localIndex],
      activeId,
      close,
      hasNext,
      hasPrevious,
      isLeaveBlocked,
      isOpen: activeId !== null,
      next,
      open,
      previous,
      registerLeaveGuard,
      setLeaveBlocked,
    }),
    [
      activeId,
      close,
      hasNext,
      hasPrevious,
      isLeaveBlocked,
      localIndex,
      next,
      nominationFiles,
      open,
      outOfListFile,
      previous,
      registerLeaveGuard,
      setLeaveBlocked,
    ],
  );

  return <SidePanelContext value={value}>{props.children}</SidePanelContext>;
}
