import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import * as $api from '@api/sdk';
import type { ListedNewsEditionsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

export type ListedNewsEdition = ListedNewsEditionsDto['items'][number];

const newsKeys = {
  listNewsEditions: () => ['news', 'listNewsEditions'] as const,
};

const NEWS_EDITIONS_PAGE_SIZE = 5;

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectNewsEditions(data: InfiniteData<ListedNewsEditionsDto>) {
  return data.pages.flatMap((page) => page.items);
}

/** read on each opening: the API alone knows whether there is something to mark, and marks nothing for an impersonation */
export function useReadNewsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => $api.news.readNews({ throwOnError: true }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: authKeys.introspectSession() }),
  });
}

export const useInfiniteNewsEditionsQuery = (options: { enabled: boolean }) =>
  useInfiniteQuery({
    enabled: options.enabled,
    getNextPageParam: (lastPage: ListedNewsEditionsDto) => lastPage.nextPageIndex,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      $api.news
        .listNewsEditions({ query: { limit: NEWS_EDITIONS_PAGE_SIZE, page: pageParam }, throwOnError: true })
        .then(({ data }) => data),
    queryKey: newsKeys.listNewsEditions(),
    select: selectNewsEditions,
  });
