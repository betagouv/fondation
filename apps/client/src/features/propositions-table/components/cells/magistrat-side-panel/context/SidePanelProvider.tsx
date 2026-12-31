import { useQueryState } from 'nuqs';
import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { useUnsavedPanelGuard } from '@/shared/hooks/useLeaveGuard';
import { useRowNavigation } from '@/shared/hooks/useRowNavigation';
import { SIDE_PANEL_PROPOSITION_PARAM } from '@/utils/route-path.utils';
import type { SessionProposition } from '@queries/sessions.queries';

import { SidePanelContext, type SidePanelLeaveGuard } from './side-panel.context';

const idOf = (proposition: SessionProposition) => proposition.id;

export function SidePanelProvider(
  props: PropsWithChildren<{
    isFetching: boolean;
    isResolvingOutOfListProposition?: boolean;
    onEndReached: () => void;
    outOfListProposition?: SessionProposition | null;
    propositions: SessionProposition[];
    totalCount: number;
  }>,
) {
  const { isFetching, onEndReached, propositions, totalCount } = props;
  const { isResolvingOutOfListProposition = false, outOfListProposition = null } = props;

  const [activeId, setActiveId] = useQueryState(SIDE_PANEL_PROPOSITION_PARAM);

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
  useUnsavedPanelGuard(useCallback(() => !canLeave(), [canLeave]));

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
    onMove: useCallback((proposition: SessionProposition) => void setActiveId(proposition.id), [setActiveId]),
    rows: propositions,
  });
  const { isLoadingNext } = navigation;
  const localIndex = navigation.index;
  const hasPrevious = !!navigation.previous;
  const hasNext = !!navigation.next;

  const hasResolvedProposition = useRef(false);
  if (localIndex !== -1 || outOfListProposition) hasResolvedProposition.current = true;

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
      !hasResolvedProposition.current &&
      activeId &&
      !isFetching &&
      !isLoadingNext &&
      !isResolvingOutOfListProposition;
    if (isUnresolvableDeepLink) setActiveId(null);
  }, [activeId, isFetching, isLoadingNext, isResolvingOutOfListProposition, setActiveId]);

  const value = useMemo(
    () => ({
      activeId,
      activeProposition: localIndex === -1 ? outOfListProposition : propositions[localIndex],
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
      open,
      outOfListProposition,
      previous,
      propositions,
      registerLeaveGuard,
      setLeaveBlocked,
    ],
  );

  return <SidePanelContext value={value}>{props.children}</SidePanelContext>;
}
