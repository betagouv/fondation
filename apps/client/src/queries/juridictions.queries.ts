import { useQuery } from '@tanstack/react-query';

import * as $api from '@api/sdk';

const juridictionKeys = {
  searchJuridiction: (props: { search?: string; includIds?: readonly string[] }) => [
    'searchJuridictions',
    props,
  ],
};

export const useFoundJuridictionsQuery = (
  options: {
    includeIds?: string[];
    search?: string;
  } = {},
) =>
  useQuery({
    placeholderData: (prev) => prev,
    queryKey: juridictionKeys.searchJuridiction(options),
    queryFn: () =>
      $api.juridictions
        .search({
          query: { search: options.search, includeIds: options.includeIds?.join(',') },
          throwOnError: true,
        })
        .then(({ data }) => data),
  });
