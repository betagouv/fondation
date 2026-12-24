import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import * as $api from '@api/sdk';
import type {
  DetailedSummaryDto,
  ListedMemberSessionsDto,
  ListMembersData,
  PaginatedMemberListItemDto,
  UpdateAuditionDateDto,
  UpdateAuditionRequestDto,
  UpdateMissingEvaluationCommentDto,
  UpdateMissingEvaluationDto,
} from '@api/types';

import { auditionKeys } from './auditions.queries';
import { mapCachedNominationFiles, sessionKeys } from './nomination-sessions.queries';
import { docsKeys } from './ordre-du-jour.queries';
import { summaryKeys } from './summary.queries';

export type ListMembersOptions = {
  formations?: NonNullable<ListMembersData['query']>['formations'];
  pagination?: { pageIndex: number; pageSize: number };
  search?: string;
  sorting?: { id: string; desc: boolean }[];
};

export type MembersFilters = {
  formations?: NonNullable<ListMembersData['query']>['formations'];
  search?: string;
  statuses?: NonNullable<ListMembersData['query']>['statuses'];
};
export type MembersSorting =
  | []
  | [{ desc: boolean; id: NonNullable<NonNullable<ListMembersData['query']>['sortBy']> }];

export const memberKeys = {
  allListMemberGdsSessions: () => ['listMemberGdsSessions'] as const,

  allListMemberSessionReports: () => ['listMemberSessionReports'] as const,

  allListedMembers: () => ['listMembers'] as const,

  detailsMember: (props: { userId: string | undefined }) => ['detailsMember', props.userId] as const,

  infiniteListMembers: (props: { filters: MembersFilters; sorting: MembersSorting }) =>
    ['listMembers', 'infinite', props] as const,

  listMemberGdsSessions: (props: { userId: string | undefined }) =>
    ['listMemberGdsSessions', props.userId] as const,

  listMemberSessionReports: (props: { sessionId: string | undefined; userId: string | undefined }) =>
    ['listMemberSessionReports', props.userId, props.sessionId] as const,

  listMembers: (props: ListMembersOptions) => ['listMembers', props] as const,
};

export const useMemberListQuery = ({
  enabled,
  ...options
}: ListMembersOptions & { enabled?: boolean } = {}) =>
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

      return $api.members
        .listMembers({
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
    queryKey: memberKeys.listMembers(options),
    staleTime: 1_000,
  });

const MEMBERS_PAGE_SIZE = 50;

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectMembers(data: InfiniteData<PaginatedMemberListItemDto | null>) {
  return {
    items: data.pages.flatMap((page) => page?.items ?? []),
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

export const useInfiniteMembersQuery = (options: { filters: MembersFilters; sorting: MembersSorting }) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: PaginatedMemberListItemDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: ({ pageParam }) =>
      $api.members
        .listMembers({
          query: {
            formations: options.filters.formations ?? [],
            limit: MEMBERS_PAGE_SIZE,
            page: pageParam,
            search: options.filters.search?.trim() || undefined,
            sortBy: options.sorting[0]?.id,
            sortDirection: options.sorting[0]?.desc ? 'desc' : undefined,
            statuses: options.filters.statuses,
          },
        })
        .then(({ data = null }) => data),
    queryKey: memberKeys.infiniteListMembers(options),
    select: selectMembers,
  });

export const useDetailedMember = (options: { userId: string | undefined }) =>
  useQuery({
    enabled: !!options.userId,
    queryFn: () =>
      $api.members.detailsMember({ path: { userId: options.userId! } }).then(({ data = null }) => data),
    queryKey: memberKeys.detailsMember({ userId: options.userId }),
  });

export const useUpdateDisplayTitleMutation = (options: { userId: string }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayTitle: string | null) =>
      $api.members.updateDisplayTitle({
        body: { displayTitle },
        path: { userId: options.userId },
      }),

    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: memberKeys.detailsMember({ userId: options.userId }) }),
        queryClient.invalidateQueries({ queryKey: docsKeys.members() }),
      ]),
  });
};

export const useUpdateRecusalTitleMutation = (options: { userId: string }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recusalTitle: string | null) =>
      $api.members.updateRecusalTitle({
        body: { recusalTitle },
        path: { userId: options.userId },
      }),

    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: memberKeys.detailsMember({ userId: options.userId }) }),
  });
};

export function useExcludedJurisdictionsMutation(options: { userId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jurisdictionIds: readonly string[]) => {
      await $api.members.excludeJurisdictions({
        body: { jurisdictionIds: jurisdictionIds as string[] },
        path: { userId: options.userId },
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: memberKeys.detailsMember({ userId: options.userId }),
      });
      await queryClient.invalidateQueries({ queryKey: memberKeys.allListedMembers() });
      // the files serve the conflicts with the excluded jurisdictions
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
      await $api.members.excludeMagistrats({
        body: { magistratIds: [...magistratIds] },
        path: { userId: options.userId },
        throwOnError: true,
      });
    },
    // the files serve the members who excluded their proposed magistrat
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: memberKeys.detailsMember({ userId: options.userId }) }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles() }),
      ]),
  });
}

export type ListedMemberSession = ListedMemberSessionsDto['items'][number];

export function useListMemberGdsSessions(input: { userId: string | undefined }) {
  return useQuery({
    enabled: !!input.userId,
    queryFn: async () => {
      const { data } = await $api.members.listMemberSessions({
        path: { userId: input.userId! },
        throwOnError: true,
      });
      return data;
    },
    queryKey: memberKeys.listMemberGdsSessions(input),
  });
}

export function useListMemberSessionReports(input: {
  sessionId: string | undefined;
  userId: string | undefined;
}) {
  return useQuery({
    enabled: Boolean(input.sessionId && input.userId),
    queryFn: async () => {
      if (!input.sessionId || !input.userId) return null;

      const { data } = await $api.members.listMemberSessionReports({
        path: { sessionId: input.sessionId, userId: input.userId },
      });

      return data ?? null;
    },
    queryKey: memberKeys.listMemberSessionReports(input),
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
        summaryKeys.detailsSummary({ nominationFileId, sessionId }),
        (old: DetailedSummaryDto | undefined) => (old ? { ...old, auditionDate, auditionTime } : old),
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
          queryKey: summaryKeys.detailsSummary({ nominationFileId, sessionId }),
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
        summaryKeys.detailsSummary({ nominationFileId, sessionId }),
        (old: DetailedSummaryDto | undefined) => (old ? { ...old, missingEvaluation } : old),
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

export function useWriteNominationFileMemberMemoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { memo: string; nominationFileId: string; sessionId: string; userId: string }) =>
      $api.members.writeNominationFileMemberMemo({
        body: { memo: mutation.memo },
        path: {
          nominationFileId: mutation.nominationFileId,
          sessionId: mutation.sessionId,
          userId: mutation.userId,
        },
      }),
    // a member who became a reporter of the file is refused: the reload removes the memo from the panel,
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
