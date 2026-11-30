import { type InfiniteData, useInfiniteQuery } from '@tanstack/react-query';

import * as $api from '@api/sdk';
import type { ListActionLogsData, ListedActionLogsDto } from '@api/types';

type ActionLogsQuery = NonNullable<ListActionLogsData['query']>;

export type ActionLogsFilters = {
  actions: NonNullable<ActionLogsQuery['actions']>;
  kinds: NonNullable<ActionLogsQuery['kinds']>;
  /** the API reads its default period when none is sent */
  period: ActionLogsQuery['period'];
  personIds: string[];
  sessionIds: string[];
};

export const actionLogKeys = {
  listActionLogFilters: () => [`actionLogs`, `listActionLogFilters`] as const,
  listActionLogs: (props: { filters: ActionLogsFilters }) => [`actionLogs`, `listActionLogs`, props] as const,
};

const ACTION_LOGS_PAGE_SIZE = 50;

/**
 * An action logged while the next page loads shifts the pages by one line: the line already shown comes again
 *
 * @warning must stay stable, tanstack only reuses the selection when the function identity does not change
 */
function selectActionLogs(data: InfiniteData<ListedActionLogsDto | null>) {
  const items = new Map(data.pages.flatMap((page) => page?.items ?? []).map((item) => [item.id, item]));

  return { items: [...items.values()], totalCount: data.pages.at(-1)?.totalCount ?? 0 };
}

export const useInfiniteActionLogsQuery = (options: { filters: ActionLogsFilters }) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: ListedActionLogsDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: ({ pageParam }) =>
      $api.actionLogs
        .listActionLogs({ query: { ...options.filters, limit: ACTION_LOGS_PAGE_SIZE, page: pageParam } })
        .then(({ data }) => data ?? null),
    queryKey: actionLogKeys.listActionLogs(options),
    select: selectActionLogs,
  });

/** the filter options of the action log, shared by the filters of the table */
export const actionLogFiltersQuery = {
  queryFn: () => $api.actionLogs.listActionLogFilters({ throwOnError: true }).then(({ data }) => data),
  queryKey: actionLogKeys.listActionLogFilters(),
};
