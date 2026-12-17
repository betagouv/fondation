import { hashKey, MutationCache, type Query, QueryCache, QueryClient } from '@tanstack/react-query';

import { HttpException } from '@/utils/http-exception';

import { authKeys, type SessionUser } from './auth.queries';
import { sessionKeys } from './nomination-sessions.queries';

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: clearQueryClient, onSuccess: forgetTextsOfAnotherUser }),
  mutationCache: new MutationCache({ onError: clearQueryClient, onSettled: refreshOpenNominationFile }),
  defaultOptions: {
    mutations: { retry: false },
    queries: { retry: false },
  },
});

/** the user whose session expired: the texts they did not save wait for them to log in again */
let expiredUserId: string | null = null;

/** the list patches never reach this query and it is only active while an out-of-list panel is open */
function refreshOpenNominationFile(): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: sessionKeys.detailSessionNominationFile({ nominationFileId: undefined, sessionId: undefined }),
  });
}

async function clearQueryClient(error: Error): Promise<void> {
  console.error(error);
  if (error instanceof HttpException && error.statusCode === 401) {
    // the first 401 knows the user: the requests failing after it find the session already cleared
    expiredUserId ??= queryClient.getQueryData<SessionUser | null>(authKeys.introspectSession())?.id ?? null;
    queryClient.getQueryCache().clear();
    if (!expiredUserId) queryClient.getMutationCache().clear();
    await queryClient.invalidateQueries({
      queryKey: authKeys.introspectSession(),
    });
  }
}

function forgetTextsOfAnotherUser(data: unknown, query: Pick<Query, 'queryHash'>): void {
  if (!expiredUserId || !data || query.queryHash !== hashKey(authKeys.introspectSession())) return;
  if ((data as SessionUser).id !== expiredUserId) queryClient.getMutationCache().clear();
  expiredUserId = null;
}
