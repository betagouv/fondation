import { useQueryState } from 'nuqs';
import { useEffect } from 'react';

import { SIDE_PANEL_PROPOSITION_PARAM } from '@/utils/route-path.utils';
import { useSessionPropositionQuery, type SessionProposition } from '@queries/nomination-sessions.queries';

export function useOutOfListProposition(params: {
  fetchNextPage: () => void;
  isFiltered: boolean;
  isListPending: boolean;
  propositions: readonly SessionProposition[];
  sessionId: string;
}): { isResolving: boolean; proposition: SessionProposition | null } {
  const { fetchNextPage, isFiltered, isListPending, propositions } = params;

  const [activeId] = useQueryState(SIDE_PANEL_PROPOSITION_PARAM);
  const isInList = !!activeId && propositions.some(({ id }) => id === activeId);
  const isOutOfList = !!activeId && !isInList;

  const { data, isFetching } = useSessionPropositionQuery({
    enabled: isOutOfList && !isListPending,
    propositionId: activeId ?? undefined,
    sessionId: params.sessionId,
  });

  const proposition = isOutOfList ? (data ?? null) : null;
  const willAppearInList = !!proposition && !isFiltered;

  useEffect(() => {
    if (willAppearInList) fetchNextPage();
  }, [fetchNextPage, propositions.length, willAppearInList]);

  return { isResolving: isOutOfList && (isFetching || isListPending), proposition };
}
