import type { MutationCache, MutationKey, MutationState, QueryClient, QueryKey } from '@tanstack/react-query';

import { isPassingFailure, isRefusal } from '@/shared/hooks/useRequestFailure';

/** the text a save carries, beside what may share its request, such as the status of a report */
export type TextSave = { comment?: string };

export const carriesText = (save: MutationState<unknown, Error, TextSave>) =>
  save.variables?.comment !== undefined;

/** only the last text sent tells whether the screen is saved: the saves before it, settled, are of no use */
function forgetFormerSaves(mutationCache: MutationCache, mutationKey: MutationKey) {
  const saves = mutationCache.findAll({ mutationKey });
  const lastText = saves.findLast((save) =>
    carriesText(save.state as MutationState<unknown, Error, TextSave>),
  );
  for (const save of saves) {
    if (save !== lastText && save.state.status !== 'pending') mutationCache.remove(save);
  }
}

/**
 * the options of the mutation saving a text as it is written, to spread into `useMutation`.
 * `queryKey` is the query the text is read from, `write` puts the text sent into its data
 */
export function autosaveMutationOptions<TData, TVariables extends TextSave>(props: {
  invalidate: () => Promise<unknown>;
  mutationKey: MutationKey;
  queryClient: QueryClient;
  queryKey: QueryKey;
  write: (data: TData, variables: TVariables) => TData;
}) {
  const { invalidate, mutationKey, queryClient, queryKey, write } = props;

  return {
    mutationKey,
    // a retried save must not land after a later one, nor after what shares its request
    scope: { id: JSON.stringify(mutationKey) },
    retry: (failureCount: number, error: Error) => failureCount < 2 && isPassingFailure(error),
    // offline, the member hears at once that the text is not saved rather than seeing it wait for a connection
    networkMode: 'always' as const,
    // a text that failed still says so on coming back, however late: TanStack would drop it 5 minutes after the page
    gcTime: Infinity,

    // the editor reads its text once, on opening: coming back to it shows the cache, which must hold the last text sent
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TData | null>(queryKey);
      queryClient.setQueryData<TData | null>(queryKey, (data) => data && write(data, variables));
      return { previous };
    },

    onSettled: (_data: unknown, error: Error | null) => {
      forgetFormerSaves(queryClient.getMutationCache(), mutationKey);
      // unlike the other mutations, a failure the API did not answer with a refusal keeps the cache:
      // reading it again would put back the text the API still holds, and the member would lose theirs on coming back
      if (error && !isRefusal(error)) return;
      return invalidate();
    },
  };
}
