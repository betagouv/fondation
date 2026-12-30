import { useQuery, useQueryClient } from '@tanstack/react-query';

import { sessionKeys, type SessionProposition } from '@queries/nomination-sessions.queries';

type SeededPages = { pageParams: number[]; pages: { items: SessionProposition[] }[] };

export function useSeededPropositions(options: {
  propositions: readonly SessionProposition[];
  sessionId: string;
}): SessionProposition[] {
  const queryClient = useQueryClient();
  const queryKey = sessionKeys.listSessionPropositions({ sessionId: options.sessionId });

  const { data } = useQuery({
    queryFn: (): SeededPages =>
      queryClient.getQueryData<SeededPages>(queryKey) ?? {
        pageParams: [0],
        pages: [{ items: [...options.propositions] }],
      },
    queryKey,
    staleTime: Infinity,
  });

  return data?.pages[0]?.items ?? [];
}
