import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import * as $api from '@api/sdk';
import type {
  DetailedSyntheseDto,
  ListedMembreSessionsDto,
  ListMembresData,
  PaginatedMembreListItemDto,
  UpdateAuditionDateDto,
  UpdateAuditionRequestDto,
  UpdateMissingEvaluationCommentDto,
  UpdateMissingEvaluationDto,
} from '@api/types';

import { auditionKeys } from './auditions.queries';
import { mapCachedNominationFiles, sessionKeys } from './nomination-sessions.queries';
import { docsKeys } from './ordre-du-jour.queries';
import { syntheseKeys } from './synthese.queries';

export type ListMembresOptions = {
  formations?: NonNullable<ListMembresData['query']>['formations'];
  pagination?: { pageIndex: number; pageSize: number };
  search?: string;
  sorting?: { id: string; desc: boolean }[];
};

export type MembresFilters = {
  formations?: NonNullable<ListMembresData['query']>['formations'];
  search?: string;
  statuses?: NonNullable<ListMembresData['query']>['statuses'];
};
export type MembresSorting =
  | []
  | [{ desc: boolean; id: NonNullable<NonNullable<ListMembresData['query']>['sortBy']> }];

export const membreKeys = {
  allListMembreGdsSessions: () => ['listMembreGdsSessions'] as const,

  allListMembreSessionRapports: () => ['listMembreSessionRapports'] as const,

  allListedMembres: () => ['listMembres'] as const,

  detailsMembre: (props: { userId: string | undefined }) => ['detailsMembre', props.userId] as const,

  infiniteListMembres: (props: { filters: MembresFilters; sorting: MembresSorting }) =>
    ['listMembres', 'infinite', props] as const,

  listMembreGdsSessions: (props: { userId: string | undefined }) =>
    ['listMembreGdsSessions', props.userId] as const,

  listMembreSessionRapports: (props: { sessionId: string | undefined; userId: string | undefined }) =>
    ['listMembreSessionRapports', props.userId, props.sessionId] as const,

  listMembres: (props: ListMembresOptions) => ['listMembres', props] as const,
};

export const useMembreListQuery = ({
  enabled,
  ...options
}: ListMembresOptions & { enabled?: boolean } = {}) =>
  useQuery({
    enabled,
    placeholderData: (prev) => prev,
    queryFn: () => {
      let page, limit;
      if (options.pagination) {
        page = options.pagination.pageIndex + 1;
        limit = options.pagination.pageSize;
      }

      let sortBy: 'firstName' | 'lastName' | undefined, sortDirection: 'desc' | undefined;
      if (options.sorting) {
        const [{ id, desc } = {}] = options.sorting;
        sortBy = id === 'lastName' ? 'lastName' : id === 'firstName' ? 'firstName' : undefined;
        sortDirection = desc ? 'desc' : undefined;
      }

      return $api.membres
        .listMembres({
          query: {
            formations: options.formations ?? [],
            limit,
            page,
            search: options.search?.trim() || undefined,
            sortBy,
            sortDirection,
          },
        })
        .then(({ data }) => data ?? null);
    },
    queryKey: membreKeys.listMembres(options),
    staleTime: 1_000,
  });

const MEMBRES_PAGE_SIZE = 50;

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectMembres(data: InfiniteData<PaginatedMembreListItemDto | null>) {
  return {
    items: data.pages.flatMap((page) => page?.items ?? []),
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

export const useInfiniteMembresQuery = (options: { filters: MembresFilters; sorting: MembresSorting }) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: PaginatedMembreListItemDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: ({ pageParam }) =>
      $api.membres
        .listMembres({
          query: {
            formations: options.filters.formations ?? [],
            limit: MEMBRES_PAGE_SIZE,
            page: pageParam,
            search: options.filters.search?.trim() || undefined,
            sortBy: options.sorting[0]?.id,
            sortDirection: options.sorting[0]?.desc ? 'desc' : undefined,
            statuses: options.filters.statuses,
          },
        })
        .then(({ data = null }) => data),
    queryKey: membreKeys.infiniteListMembres(options),
    select: selectMembres,
  });

export const useDetailedMembre = (options: { userId: string | undefined }) =>
  useQuery({
    enabled: !!options.userId,
    queryFn: () =>
      $api.membres.detailsMembre({ path: { userId: options.userId! } }).then(({ data = null }) => data),
    queryKey: membreKeys.detailsMembre({ userId: options.userId }),
  });

export const useUpdateTitreMutation = (options: { userId: string }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (titre: string | null) =>
      $api.membres.updateTitre({
        body: { titre },
        path: { userId: options.userId },
      }),

    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: membreKeys.detailsMembre({ userId: options.userId }) }),
        queryClient.invalidateQueries({ queryKey: docsKeys.membres() }),
      ]),
  });
};

export const useUpdateTitreDeDeportMutation = (options: { userId: string }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (titreDeDeport: string | null) =>
      $api.membres.updateTitreDeDeport({
        body: { titreDeDeport },
        path: { userId: options.userId },
      }),

    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: membreKeys.detailsMembre({ userId: options.userId }) }),
  });
};

export function useExcludedJuridictionsMutation(options: { userId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (juridictionIds: readonly string[]) => {
      await $api.membres.excludeJuridictions({
        body: { juridictionIds: juridictionIds as string[] },
        path: { userId: options.userId },
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: membreKeys.detailsMembre({ userId: options.userId }),
      });
      await queryClient.invalidateQueries({ queryKey: membreKeys.allListedMembres() });
      // the files serve the conflicts with the excluded juridictions
      await queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles() });
      await queryClient.invalidateQueries({
        queryKey: sessionKeys.detailSessionNominationFile({
          nominationFileId: undefined,
          sessionId: undefined,
        }),
      });
    },
  });
}

export function useExcludedMagistratsMutation(options: { userId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (magistratIds: readonly string[]) => {
      await $api.membres.excludeMagistrats({
        body: { magistratIds: [...magistratIds] },
        path: { userId: options.userId },
        throwOnError: true,
      });
    },
    // the files serve the membres who excluded their proposed magistrat
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: membreKeys.detailsMembre({ userId: options.userId }) }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles() }),
      ]),
  });
}

export type ListedMembreSession = ListedMembreSessionsDto['items'][number];

export function useListMembreGdsSessions(input: { userId: string | undefined }) {
  return useQuery({
    enabled: !!input.userId,
    queryFn: async () => {
      const { data } = await $api.membres.listMembreSessions({
        path: { userId: input.userId! },
        throwOnError: true,
      });
      return data;
    },
    queryKey: membreKeys.listMembreGdsSessions(input),
  });
}

export function useListMembreSessionRapports(input: {
  sessionId: string | undefined;
  userId: string | undefined;
}) {
  return useQuery({
    enabled: Boolean(input.sessionId && input.userId),
    queryFn: async () => {
      if (!input.sessionId || !input.userId) return null;

      const { data } = await $api.membres.listMembreSessionRapports({
        path: { sessionId: input.sessionId, userId: input.userId },
      });

      return data ?? null;
    },
    queryKey: membreKeys.listMembreSessionRapports(input),
  });
}

export function useUpdateNominationFileCommentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { sessionId: string; nominationFileId: string; comment: string | null }) => {
      await $api.sessions.updateNominationFileComment({
        body: { comment: mutation.comment },
        path: { nominationFileId: mutation.nominationFileId, sessionId: mutation.sessionId },
      });
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) => {
      // not awaited: "Valider" would wait for every loaded page
      void queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      // the side panel reads a file left out of the loaded list on its own
      void queryClient.invalidateQueries({
        queryKey: sessionKeys.detailSessionNominationFile({ nominationFileId, sessionId }),
      });
    },
    onSuccess: (_, { comment, nominationFileId, sessionId }) => {
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((file) =>
          file.id === nominationFileId
            ? { ...file, comment, commentLastChange: comment ? file.commentLastChange : null }
            : file,
        ),
      );
    },
  });
}

export function useUpdateNominationFileAuditionDateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: UpdateAuditionDateDto & { sessionId: string; nominationFileId: string }) => {
      await $api.sessions.updateNominationFileAuditionDate({
        body: { auditionDate: mutation.auditionDate, auditionTime: mutation.auditionTime },
        path: { nominationFileId: mutation.nominationFileId, sessionId: mutation.sessionId },
      });
    },
    onSuccess: (_, { sessionId, nominationFileId, auditionDate, auditionTime }) => {
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((file) =>
          file.id === nominationFileId
            ? {
                ...file,
                auditionDate,
                auditionTime: auditionTime
                  ? {
                      hours: auditionTime.hours,
                      minutes: auditionTime.minutes ?? 0,
                      seconds: auditionTime.seconds ?? 0,
                    }
                  : null,
              }
            : file,
        ),
      );

      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        (old: DetailedSyntheseDto | undefined) => (old ? { ...old, auditionDate, auditionTime } : old),
      );
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.detailSessionNominationFile({ nominationFileId, sessionId }),
        }),
      ]),
  });
}

export function useUpdateNominationFileAuditionRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      mutation: UpdateAuditionRequestDto & { nominationFileId: string; sessionId: string },
    ) => {
      await $api.sessions.updateNominationFileAuditionRequest({
        body: { requested: mutation.requested },
        path: { nominationFileId: mutation.nominationFileId, sessionId: mutation.sessionId },
      });
    },
    onSuccess: (_, { nominationFileId, requested, sessionId }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((file) =>
          file.id === nominationFileId
            ? {
                ...file,
                auditionDate: requested ? file.auditionDate : null,
                auditionRequired: requested,
                // the toggle is locked where the position sets the audition: only the secretariat adds one
                auditionRequirement: requested ? 'SECRETARIAT' : null,
                auditionTime: requested ? file.auditionTime : null,
              }
            : file,
        ),
      ),
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.detailSessionNominationFile({ nominationFileId, sessionId }),
        }),
        queryClient.invalidateQueries({
          queryKey: syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        }),
      ]),
  });
}

export function useUpdateNominationFileMissingEvaluationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      mutation: UpdateMissingEvaluationDto & { sessionId: string; nominationFileId: string },
    ) => {
      await $api.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: mutation.missingEvaluation },
        path: { nominationFileId: mutation.nominationFileId, sessionId: mutation.sessionId },
      });
    },
    onSuccess: (_, { sessionId, nominationFileId, missingEvaluation }) => {
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((file) =>
          file.id === nominationFileId
            ? {
                ...file,
                missingEvaluation,
                missingEvaluationComment: missingEvaluation ? file.missingEvaluationComment : null,
              }
            : file,
        ),
      );

      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        (old: DetailedSyntheseDto | undefined) => (old ? { ...old, missingEvaluation } : old),
      );
    },
    onSettled: (_data, _error, { sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionNominationFiles({ sessionId }),
        }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.nominationFilesStatusCounts({ sessionId }),
        }),
      ]),
  });
}

export function useUpdateNominationFileMissingEvaluationCommentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      mutation: UpdateMissingEvaluationCommentDto & { sessionId: string; nominationFileId: string },
    ) => {
      await $api.sessions.updateNominationFileMissingEvaluationComment({
        body: { comment: mutation.comment },
        path: { nominationFileId: mutation.nominationFileId, sessionId: mutation.sessionId },
      });
    },
    onSuccess: (_, { sessionId, nominationFileId, comment }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((file) =>
          file.id === nominationFileId ? { ...file, missingEvaluationComment: comment } : file,
        ),
      ),
    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: sessionKeys.nominationFilesStatusCounts({ sessionId }),
      }),
  });
}

export function useWriteNominationFileMembreMemoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { memo: string; nominationFileId: string; sessionId: string; userId: string }) =>
      $api.membres.writeNominationFileMembreMemo({
        body: { memo: mutation.memo },
        path: {
          nominationFileId: mutation.nominationFileId,
          sessionId: mutation.sessionId,
          userId: mutation.userId,
        },
      }),
    // a membre who became a rapporteur of the file is refused: the reload removes the memo from the panel,
    // while a success, patched below, does not refetch every loaded page
    onError: (_error, { sessionId }) =>
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) }),
    // the side panel reads a file left out of the loaded list on its own
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: sessionKeys.detailSessionNominationFile({ nominationFileId, sessionId }),
      }),
    onSuccess: (_, { memo, nominationFileId, sessionId }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((item) =>
          item.id === nominationFileId
            ? { ...item, memo: { value: memo.trim() || null, visibility: 'VISIBLE' } }
            : item,
        ),
      ),
  });
}
