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
    queryFn: () =>
      $api.juridictions
        .search({
          query: { includeIds: options.includeIds?.join(','), search: options.search },
          throwOnError: true,
        })
        .then(({ data }) => data),
    queryKey: juridictionKeys.searchJuridiction(options),
  });
