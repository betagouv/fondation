import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { ObservationBlockTrackingStatusEnum } from '@/shared/enums/observation-block-tracking-status.enum';
import type { ObservationFollowUpEnum } from '@/shared/enums/observation-follow-up.enum';
import { fileNameFromResponse, saveBlob } from '@/utils/file.utils';
import { multipartJson } from '@/utils/multipart-json';
import { withValidationError } from '@/utils/validation-error';
import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type {
  CreateObservationDto,
  CreateObservationsDto,
  GetObservationDetailsResponseDto,
  ListedFollowedUpObservationsDto,
  ListedSessionObservationsDto,
  ListObservationsResponseDto,
  ListSessionObservationsData,
  ScheduleObservantAuditionDto,
  UpdateObservationDto,
  WriteMemberCommentDto,
} from '@api/types';

import { auditionKeys } from './auditions.queries';
import { autosaveMutationOptions } from './autosave-mutation';
import { MAGISTRAT_SEARCH_MIN_LENGTH } from './magistrats.queries';
import { mapCachedNominationFiles, sessionKeys } from './nomination-sessions.queries';

export type Observation = ListObservationsResponseDto['observations'][number];
export type Observant = NonNullable<Observation['magistrat']>;
export type SessionObservation = ListedSessionObservationsDto['items'][number];

export type SessionObservationsSortBy = NonNullable<
  NonNullable<ListSessionObservationsData['query']>['sortBy']
>;

type SessionObservationsFilters = {
  followUps: string[];
  search: string;
  sortBy: SessionObservationsSortBy;
  sortDesc: boolean;
};

export type FollowedUpObservation = ListedFollowedUpObservationsDto['items'][number];
/** a row of the observations of a session or of their tracking, without what only one of them offers */
export type ListedObservation = FollowedUpObservation['observation'];
export type SessionStatus = FollowedUpObservation['session']['status'];
export type FollowedUpObservationsSorting = [{ desc: boolean; id: 'dateReception' }];

/** the filters, the search and the sort of the tracking table, shared by its two tabs */
export type FollowedUpObservationsTableState = {
  followUps: string[];
  search: string;
  sessionStatuses: SessionStatus[];
  sessionYears: string[];
  sorting: FollowedUpObservationsSorting;
  trackingStatuses: ObservationBlockTrackingStatusEnum[];
};

type FollowedUpObservationsFilters = FollowedUpObservationsTableState & { formation: FormationEnum };

// the list and its export take the same parameters
const followedUpObservationsQuery = (state: FollowedUpObservationsTableState) => {
  const [sort] = state.sorting;
  return {
    followUps: state.followUps.length ? state.followUps.join(',') : undefined,
    search: state.search || undefined,
    sessionStatuses: state.sessionStatuses.length ? state.sessionStatuses.join(',') : undefined,
    sessionYears: state.sessionYears.length ? state.sessionYears.join(',') : undefined,
    sortBy: sort.id,
    sortDesc: sort.desc ? 'true' : undefined,
    trackingStatuses: state.trackingStatuses.length ? state.trackingStatuses.join(',') : undefined,
  };
};

const SESSION_OBSERVATIONS_PAGE_SIZE = 50;

export const observationKeys = {
  /** the observations tracking table, across sessions: stale once any observation changes */
  followedUp: () => ['observations', 'followedUp'] as const,
  followedUpList: (filters: FollowedUpObservationsFilters) =>
    [...observationKeys.followedUp(), filters] as const,
  followedUpSessionYears: (formation: FormationEnum) =>
    [...observationKeys.followedUp(), 'sessionYears', formation] as const,
  /** the list and the count of the observations tab, both stale once an observation of the session changes */
  session: (props: { sessionId: string }) => ['observations', 'session', props] as const,
  sessionCount: (props: { sessionId: string }) => [...observationKeys.session(props), 'count'] as const,
  /** the propositions of the session the observant already observed */
  sessionObservedNominationFiles: (props: { magistratId: string; sessionId: string }) =>
    [...observationKeys.session({ sessionId: props.sessionId }), 'observed', props.magistratId] as const,
  sessionList: (props: { filters: SessionObservationsFilters; sessionId: string }) =>
    [...observationKeys.session({ sessionId: props.sessionId }), 'list', props.filters] as const,
  observations: (props?: { sessionId: string; nominationFileId: string | undefined }) =>
    ['observations', props] as const,
  allObservationDetails: () => ['observationDetails'] as const,
  allObservations: () => ['observations'] as const,
  /** a follow-up given in a session changes what the files of the later sessions show */
  allPriorFollowUps: () => ['observations', 'priorFollowUps'] as const,
  priorFollowUps: (props: { nominationFileId: string; sessionId: string }) =>
    [...observationKeys.allPriorFollowUps(), props] as const,
  observationDetails: (props: { sessionId: string; nominationFileId: string; observationId: string }) =>
    ['observationDetails', props] as const,
  searchMagistrats: (props?: { search?: string }) => ['searchMagistrats', props?.search] as const,
  /** the files an observation can link, from the other observations of its observant */
  allObservationAttachments: () => ['observation', 'attachments'] as const,
  observationAttachments: (props?: { magistratId?: string }) =>
    [...observationKeys.allObservationAttachments(), props?.magistratId] as const,
};

export function useObservationDetailsQuery(props: {
  sessionId: string;
  nominationFileId: string;
  observationId: string;
}) {
  return useQuery({
    enabled: !!props.sessionId && !!props.nominationFileId && !!props.observationId,
    queryKey: observationKeys.observationDetails(props),
    queryFn: async () => {
      const { data } = await $api.observations.getObservationDetails({
        path: {
          sessionId: props.sessionId,
          nominationFileId: props.nominationFileId,
          observationId: props.observationId,
        },
      });

      if (data?.memberComment?.visibility === 'VISIBLE') {
        data.memberComment.comment = withScreenshotUrls(
          data.memberComment.comment,
          data.memberComment.screenshots,
        );
      }

      return data ?? null;
    },
  });
}

export const usePriorFollowUpsQuery = (props: { nominationFileId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.observations.findPriorFollowUps({ path: props, throwOnError: true });
      return data.followUps;
    },
    queryKey: observationKeys.priorFollowUps(props),
  });

export function useSearchMagistratsQuery(search: string) {
  return useQuery({
    enabled: search.length >= MAGISTRAT_SEARCH_MIN_LENGTH,
    queryKey: observationKeys.searchMagistrats({ search }),
    queryFn: async () => {
      const { data } = await $api.magistrats.searchMagistrats({
        query: {
          search,
          limit: 10,
        },
        throwOnError: true,
      });

      return data.items;
    },
  });
}

export function useObservationsQuery(props: { sessionId: string; nominationFileId: string | undefined }) {
  return useQuery({
    enabled: !!props.nominationFileId,
    queryKey: observationKeys.observations(props),
    queryFn: async (): Promise<ListObservationsResponseDto> => {
      const empty = { canManageAttachments: false, observations: [] };
      if (!props.nominationFileId) return empty;
      const { data } = await $api.observations.listObservations({
        path: { sessionId: props.sessionId, nominationFileId: props.nominationFileId },
      });
      return data ?? empty;
    },
  });
}

export const useSessionObservationsCountQuery = (props: { sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.observations.countSessionObservations({ path: props, throwOnError: true });
      return data;
    },
    queryKey: observationKeys.sessionCount(props),
  });

/** without an observant, nothing to ask */
export const useObservedNominationFilesQuery = (props: { magistratId?: string; sessionId: string }) =>
  useQuery({
    enabled: !!props.magistratId,
    queryFn: async () => {
      const { data } = await $api.observations.listObservedNominationFiles({
        path: { sessionId: props.sessionId },
        query: { magistratId: props.magistratId! },
        throwOnError: true,
      });
      return data;
    },
    queryKey: observationKeys.sessionObservedNominationFiles({
      magistratId: props.magistratId ?? '',
      sessionId: props.sessionId,
    }),
  });

export const useInfiniteSessionObservationsQuery = (props: {
  filters: SessionObservationsFilters;
  sessionId: string;
}) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: ListedSessionObservationsDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { followUps, search, sortBy, sortDesc } = props.filters;
      const { data = null } = await $api.observations.listSessionObservations({
        path: { sessionId: props.sessionId },
        query: {
          followUps: followUps.length ? followUps.join(',') : undefined,
          limit: SESSION_OBSERVATIONS_PAGE_SIZE,
          page: pageParam,
          search: search || undefined,
          sortBy,
          sortDesc: sortDesc ? 'true' : undefined,
        },
      });
      return data;
    },
    queryKey: observationKeys.sessionList(props),
    select: (data) => ({
      items: data.pages.flatMap((page) => page?.items ?? []),
      totalCount: data.pages.at(-1)?.totalCount ?? 0,
    }),
  });

export const useInfiniteFollowedUpObservationsQuery = (filters: FollowedUpObservationsFilters) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: ListedFollowedUpObservationsDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data = null } = await $api.observations.listFollowedUpObservations({
        query: {
          ...followedUpObservationsQuery(filters),
          formation: filters.formation,
          limit: SESSION_OBSERVATIONS_PAGE_SIZE,
          page: pageParam,
        },
      });
      return data;
    },
    queryKey: observationKeys.followedUpList(filters),
    select: (data) => ({
      items: data.pages.flatMap((page) => page?.items ?? []),
      totalCount: data.pages.at(-1)?.totalCount ?? 0,
    }),
  });

/** without filters, every observation with a suite; without a formation, one sheet per formation */
export const useListFollowedUpObservationsAsExcelMutation = () =>
  useMutation({
    mutationFn: async (props: {
      filters: FollowedUpObservationsTableState | null;
      formation: FormationEnum | null;
      signal: AbortSignal;
    }): Promise<void> => {
      const { data, response } = await $api.observations.listFollowedUpObservationsAsExcel({
        parseAs: 'blob',
        query: {
          ...(props.filters && followedUpObservationsQuery(props.filters)),
          formation: props.formation ?? undefined,
        },
      });
      if (props.signal.aborted) return;
      saveBlob(data as Blob, fileNameFromResponse(response, 'suivi-des-observations.xlsx'));
    },
  });

export const getFollowedUpObservationSessionYearsQueryOptions = (formation: FormationEnum) =>
  ({
    queryFn: async () => {
      const { data } = await $api.observations.listFollowedUpObservationSessionYears({
        query: { formation },
        throwOnError: true,
      });
      return data;
    },
    queryKey: observationKeys.followedUpSessionYears(formation),
  }) as const;

export function useCreateObservationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      sessionId: string;
      nominationFileId: string;
      magistratId: string;
      dateReception: string;
      description: string | undefined | null;
      files: File[];
      linkedObservationsAttachments: { observationId: string; fileId: string }[];
    }): Promise<{ id: string } | null> => {
      const { files, ...form } = mutation;
      const { data } = await withValidationError(() =>
        $api.observations.createObservation({
          body: {
            files,
            form: multipartJson(form satisfies CreateObservationDto['form']),
          },
          path: { sessionId: mutation.sessionId, nominationFileId: mutation.nominationFileId },
        }),
      );
      return data ?? null;
    },
    onSettled: (_data, _error, { magistratId, sessionId, nominationFileId }) =>
      Promise.allSettled([
        // its files become linkable from the other observations of the observant
        queryClient.invalidateQueries({ queryKey: observationKeys.observationAttachments({ magistratId }) }),
        queryClient.invalidateQueries({
          queryKey: observationKeys.observations({ sessionId, nominationFileId }),
        }),
        queryClient.invalidateQueries({ queryKey: observationKeys.session({ sessionId }) }),
        queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionNominationFiles({ sessionId }),
        }),
      ]),
  });
}

/** the same observation on several propositions of a session, all of them or none */
export function useCreateObservationsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      dateReception: string;
      description: string | undefined | null;
      files: File[];
      linkedObservationsAttachments: { fileId: string; observationId: string }[];
      magistratId: string;
      nominationFileIds: readonly string[];
      sessionId: string;
    }): Promise<void> => {
      const { files, nominationFileIds, sessionId, ...form } = mutation;
      await withValidationError(() =>
        $api.observations.createObservations({
          body: {
            files,
            form: multipartJson({
              ...form,
              nominationFileIds: [...nominationFileIds],
            } satisfies CreateObservationsDto['form']),
          },
          path: { sessionId },
          throwOnError: true,
        }),
      );
    },
    onSettled: (_data, _error, { magistratId, sessionId }) =>
      Promise.allSettled([
        // the lists of each proposition, of the session and of the tracking
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservations() }),
        // the other observations of the observant link to the new ones
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservationDetails() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.observationAttachments({ magistratId }) }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) }),
      ]),
  });
}

export function useDeleteObservationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      sessionId: string;
      observationId: string;
      nominationFileId: string;
    }): Promise<void> => {
      await $api.observations.deleteObservation({
        path: {
          sessionId: mutation.sessionId,
          nominationFileId: mutation.nominationFileId,
          observationId: mutation.observationId,
        },
      });
    },
    onSettled: (_data, _error, { sessionId, nominationFileId }) =>
      Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({
          queryKey: observationKeys.observations({ sessionId, nominationFileId }),
        }),
        queryClient.invalidateQueries({ queryKey: observationKeys.session({ sessionId }) }),
        queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allPriorFollowUps() }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionNominationFiles({ sessionId }),
        }),
      ]),
  });
}

export function useGetObservationFileUrlMutation() {
  return useMutation({
    mutationFn: async (params: {
      sessionId: string;
      nominationFileId: string;
      observationId: string;
      fileId: string;
    }): Promise<string> => {
      const { data } = await $api.observations.getObservationFileUrl({
        path: {
          sessionId: params.sessionId,
          nominationFileId: params.nominationFileId,
          observationId: params.observationId,
          fileId: params.fileId,
        },
      });
      if (!data?.url) throw new Error('URL not found');
      return data.url;
    },
  });
}

export function useUpdateObservationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      sessionId: string;
      observationId: string;
      nominationFileId: string;
      dateReception: string;
      magistratId: string;
      description: string | undefined | null;
      files?: File[];
      detachFileIds?: string[];
      linkedObservationsAttachments: { observationId: string; fileId: string }[];
    }): Promise<void> => {
      const { files, sessionId, nominationFileId, observationId, ...form } = mutation;
      await withValidationError(() =>
        $api.observations.updateObservation({
          path: { sessionId, nominationFileId, observationId },
          body: {
            files,
            form: multipartJson(form satisfies UpdateObservationDto['form']),
          },
        }),
      );
    },
    onSettled: (_data, _error, { magistratId, sessionId, nominationFileId, observationId }) =>
      Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        // files added or detached change what the other observations of the observant can link
        queryClient.invalidateQueries({ queryKey: observationKeys.observationAttachments({ magistratId }) }),
        queryClient.invalidateQueries({
          queryKey: observationKeys.observationDetails({
            sessionId,
            nominationFileId,
            observationId,
          }),
        }),
        queryClient.invalidateQueries({
          queryKey: observationKeys.observations({ sessionId, nominationFileId }),
        }),
        queryClient.invalidateQueries({ queryKey: observationKeys.session({ sessionId }) }),
        queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allPriorFollowUps() }),
        queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionNominationFiles({ sessionId }),
        }),
      ]),
  });
}

export function useRenameObservationFileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      fileId: string;
      name: string;
      nominationFileId: string;
      observationId: string;
      sessionId: string;
    }): Promise<void> => {
      const { name, ...path } = mutation;
      await $api.observations.renameObservationFile({ body: { name }, path });
    },
    onSettled: (_data, _error, { nominationFileId, observationId, sessionId }) =>
      Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: observationKeys.observationDetails({ nominationFileId, observationId, sessionId }),
        }),
        // the lists of a file and of a session show the names of the files too, as do the files to link
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservations() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservationAttachments() }),
      ]),
  });
}

export function useAttachObservationMemberCommentScreenshotsMutation() {
  return useMutation({
    mutationFn: async (params: {
      sessionId: string;
      nominationFileId: string;
      observationId: string;
      files: File[];
    }): Promise<{ items: { id: string; name: string; url: string }[] }> => {
      const { data } = await $api.observations.attachMemberCommentScreenshots({
        path: {
          sessionId: params.sessionId,
          nominationFileId: params.nominationFileId,
          observationId: params.observationId,
        },
        body: {
          files: params.files,
        },
      });
      return data ?? { items: [] };
    },
  });
}

export const observationMutationKeys = {
  writeMemberComment: (props: { observationId: string }) => ['writeMemberComment', props.observationId],
};

export function useWriteObservationMemberCommentMutation(path: {
  nominationFileId: string;
  observationId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = observationKeys.observationDetails(path);
  return useMutation({
    ...autosaveMutationOptions({
      invalidate: () => queryClient.invalidateQueries({ queryKey }),
      mutationKey: observationMutationKeys.writeMemberComment(path),
      queryClient,
      queryKey,
      // a first comment starts from none
      write: (
        observation: GetObservationDetailsResponseDto,
        { text }: { text: string },
      ): GetObservationDetailsResponseDto => ({
        ...observation,
        memberComment: {
          comment: text,
          screenshots:
            observation.memberComment?.visibility === 'VISIBLE' ? observation.memberComment.screenshots : [],
          visibility: 'VISIBLE',
        },
      }),
    }),

    mutationFn: async ({ text }: { text: string }): Promise<void> => {
      const body: WriteMemberCommentDto = { comment: text };
      await $api.observations.writeMemberComment({ body, path });
    },
  });
}

// the tracking belongs to the bloc: every row of the observant in the session changes with it
export function useUpdateObservationBlockTrackingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: {
      comment: string | null;
      magistratId: string;
      sessionId: string;
      status: ObservationBlockTrackingStatusEnum;
    }) => {
      const { comment, magistratId, sessionId, status } = mutation;
      return $api.observations.updateObservationBlockTracking({
        body: { comment, status },
        path: { magistratId, sessionId },
        throwOnError: true,
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
  });
}

export function useFollowUpOnObservationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      sessionId: string;
      nominationFileId: string;
      observationId: string;
      followUp: ObservationFollowUpEnum | null;
      comment: string | null;
    }) => {
      const { sessionId, nominationFileId, observationId, followUp, comment } = mutation;

      await $api.observations.followUpOnObservation({
        body: { comment: followUp === null ? null : comment, followUp },
        path: { sessionId, nominationFileId, observationId },
      });
    },
    onSuccess: (_data, { sessionId, nominationFileId, observationId, followUp }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) },
        mapCachedNominationFiles((item) =>
          item.id === nominationFileId
            ? {
                ...item,
                observations: item.observations.map((observation) =>
                  observation.id === observationId ? { ...observation, followUp } : observation,
                ),
              }
            : item,
        ),
      ),
    onSettled: (_data, _error, { sessionId, nominationFileId, observationId }) =>
      Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: observationKeys.observationDetails({
            sessionId,
            nominationFileId,
            observationId,
          }),
        }),
        queryClient.invalidateQueries({ queryKey: observationKeys.session({ sessionId }) }),
        queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allPriorFollowUps() }),
      ]),
  });
}

export function useFollowUpOnObservationsMutation(props: { sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      comment: string | null;
      followUp: ObservationFollowUpEnum | null;
      observationIds: readonly string[];
    }) => {
      await $api.observations.followUpOnObservations({
        body: { ...body, observationIds: [...body.observationIds] },
        path: props,
        throwOnError: true,
      });
    },
    onSettled: () =>
      Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: observationKeys.session(props) }),
        queryClient.invalidateQueries({ queryKey: observationKeys.followedUp() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservationDetails() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allPriorFollowUps() }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles(props) }),
      ]),
  });
}

export const useListObservationsAttachments = (query: {
  magistratId?: string | null;
  excludeObservationId?: string | null;
  sessionId: string;
}) =>
  useQuery({
    enabled: !!query.magistratId,
    queryKey: observationKeys.observationAttachments({
      magistratId: query.magistratId ?? undefined,
    }),
    queryFn: () =>
      $api.observations
        .listObservationsAttachments({
          priority: 'low',
          query: {
            magistratId: query.magistratId ?? undefined,
            excludeObservationId: query.excludeObservationId ?? undefined,
          },
          path: { sessionId: query.sessionId },
        })
        .then(({ data = null }) => data),
  });

// the audition belongs to the observant: every observation they made in the session shows it
export function useScheduleObservantAuditionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      mutation: ScheduleObservantAuditionDto & {
        nominationFileId: string;
        observationId: string;
        sessionId: string;
      },
    ) => {
      const { nominationFileId, observationId, sessionId, ...body } = mutation;
      await $api.observations.scheduleObservantAudition({
        body,
        path: { nominationFileId, observationId, sessionId },
      });
    },
    onSettled: (_data, _error, { sessionId }) =>
      Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservationDetails() }),
        queryClient.invalidateQueries({ queryKey: observationKeys.allObservations() }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) }),
      ]),
  });
}
