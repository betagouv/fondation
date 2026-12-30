import { createSerializer, parseAsIndex, useQueryStates } from 'nuqs';

import { parseAsFilters } from '@/shared/ui/data-table';
import { getSessionPath } from '@/utils/route-path.utils';

const RAPPORTEURS_FILTER_ID = 'rapporteurs';

function myPropositionsFilter(userId: string) {
  return { id: RAPPORTEURS_FILTER_ID, value: [userId] };
}

const serializeFilters = createSerializer({ filters: parseAsFilters });

export function getMySessionPropositionsPath(params: { sessionId: string; userId: string }): string {
  return serializeFilters(getSessionPath({ context: 'membre', sessionId: params.sessionId }), {
    filters: [myPropositionsFilter(params.userId)],
  });
}

export function useMyPropositionsFilter(userId: string | undefined) {
  const [{ filters }, setQueryState] = useQueryStates({
    filters: parseAsFilters.withDefault([]),
    page: parseAsIndex.withDefault(0),
  });

  const rapporteurIds = filters.find(({ id }) => id === RAPPORTEURS_FILTER_ID)?.value as string[] | undefined;
  const isMine = !!userId && rapporteurIds?.length === 1 && rapporteurIds[0] === userId;

  const setIsMine = (mine: boolean) => {
    const others = filters.filter(({ id }) => id !== RAPPORTEURS_FILTER_ID);
    setQueryState({
      filters: mine && userId ? others.concat(myPropositionsFilter(userId)) : others,
      page: null,
    });
  };

  return [isMine, setIsMine] as const;
}
