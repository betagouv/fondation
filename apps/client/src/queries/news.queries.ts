import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import { dateOnlyToIso } from '@/utils/date-only.util';
import * as $api from '@api/sdk';
import type { ListedNewsEditionsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

export type ListedNewsEdition = ListedNewsEditionsDto['items'][number];

const newsKeys = {
  listNewsEditions: () => ['news', 'listNewsEditions'] as const,
};

const NEWS_EDITIONS_PAGE_SIZE = 5;

/**
 * A deployment that publishes an edition while the panel is open shifts the pages: the next one starts again with the last edition shown.
 * @warning must stay stable, tanstack only reuses the selection when the function identity does not change
 */
function selectNewsEditions(data: InfiniteData<ListedNewsEditionsDto>) {
  const editions = new Map<string, ListedNewsEdition>();
  for (const edition of data.pages.flatMap((page) => page.items)) {
    const publishedOn = dateOnlyToIso(edition.publishedOn);
    if (!editions.has(publishedOn)) editions.set(publishedOn, edition);
  }
  return [...editions.values()];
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
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      $api.news
        .listNewsEditions({ query: { limit: NEWS_EDITIONS_PAGE_SIZE, page: pageParam }, throwOnError: true })
        .then(({ data }) => data),
    queryKey: newsKeys.listNewsEditions(),
    select: selectNewsEditions,

    getNextPageParam: (lastPage: ListedNewsEditionsDto) => lastPage.nextPageIndex,
  });
