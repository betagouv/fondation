import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { fileNameFromResponse, saveBlob } from '@/utils/file.utils';
import { HttpException } from '@/utils/http-exception';
import { multipartJson } from '@/utils/multipart-json';
import * as $api from '@api/sdk';
import type {
  AffectRapporteursDto,
  ImportNominationSessionFromLodamXlsxDto,
  ListedNominationSessionsDto,
  ListedPropositionAttachmentDto,
  ListPropositionsData,
  ListSessionsOfTypeGardeDesSceauxData,
  PaginatedPropositions,
  UpdatePropositionsMembresDeportesDto,
  UpdatePropositionsPrioritiesDto,
  UploadPropositionAttachmentsDto,
} from '@api/types';

import { observationKeys } from './observations.queries';
import { ordreDuJourKeys, procesVerbalKeys, noticeDeRestitutionKeys } from './ordre-du-jour.queries';

type NonNullableKey<Parts extends unknown[], Rest extends unknown[] = []> = Parts extends never[]
  ? Rest
  : Parts extends [infer Head, ...infer Tail]
    ? Head extends undefined | null
      ? NonNullableKey<Tail, Rest>
      : Head extends Record<string, never>
        ? NonNullableKey<Tail, Rest>
        : NonNullableKey<Tail, [...Rest, Head]>
    : Rest;

function key<const Parts extends unknown[]>(...parts: Parts): NonNullableKey<Parts> {
  return parts.filter((x): x is NonNullable<typeof x> => {
    if (x === undefined || x === null) return false;

    if (typeof x === 'object') return Object.keys(x).length > 0;
    return true;
  }) as NonNullableKey<Parts>;
}

export type GdsSessionsFilters = { formations?: FormationEnum[] };
export type GdsSessionsSorting =
  | []
  | [
      {
        desc: boolean;
        id: NonNullable<NonNullable<ListSessionsOfTypeGardeDesSceauxData['query']>['sortBy']>;
      },
    ];

export const sessionKeys = {
  countUnaffectedPropositions: (props?: { sessionId: string }) =>
    key('sessions', 'countUnaffectedPropositions', props?.sessionId),
  countUsersNewSessions: () => key('sessions', 'countUsersNewSessions'),
  detailAffectationHistory: (props: { sessionId: string }) =>
    key('sessions', 'detailAffectationHistory', props.sessionId),
  detailSession: (props?: { sessionId: string | undefined }) =>
    key('sessions', 'detailSession', props?.sessionId),
  detailSessionComment: (props: { sessionId: string }) =>
    key('sessions', 'detailSessionComment', props.sessionId),
  detailSessionProposition: (props: { propositionId: string | undefined; sessionId: string | undefined }) =>
    key('sessions', 'detailSessionProposition', props.sessionId, props.propositionId),
  listCurrentlyAffectedRapporteurs: (props?: { sessionId: string }) =>
    key('sessions', 'listCurrentlyAffectedRapporteurs', props?.sessionId),
  listGdsSessions: (props?: { filters: GdsSessionsFilters; sorting: GdsSessionsSorting }) =>
    key('sessions', 'listGdsSessions', props),
  listPropositionAttachments: (props: { propositionId: string; sessionId: string }) =>
    key('sessions', 'listPropositionAttachments', props.sessionId, props.propositionId),
  listSessionAttachments: (props: { sessionId: string }) =>
    key('sessions', 'listSessionAttachments', props.sessionId),
  listSessionPropositions: (props?: { sessionId: string; [k: string]: unknown }) => {
    const { sessionId, ...rest } = props ?? {};
    return key('sessions', 'listSessionPropositions', sessionId, rest);
  },
  lolfiMagistratUrl: (props?: { propositionId?: string; sessionId: string }) =>
    key('sessions', 'lolfiMagistratUrl', props?.sessionId, props?.propositionId),
  propositionsStatusCounts: (props?: { sessionId: string }) =>
    key('sessions', 'propositionsStatusCounts', props?.sessionId),
};

const doesQueryKey = {
  matchesAny:
    (...keys: (readonly unknown[])[]) =>
    ({ queryKey }: { queryKey: readonly unknown[] }) =>
      keys.some((key) =>
        key.every((x, i) =>
          typeof queryKey[i] === 'string' || typeof queryKey[i] === 'number'
            ? queryKey[i] === x
            : JSON.stringify(queryKey[i]) === JSON.stringify(x),
        ),
      ),
} as const;

export const useDetailAffectationHistoryQuery = (sessionId: string) =>
  useQuery({
    queryFn: () =>
      $api.sessions.detailAffectationHistory({ path: { sessionId } }).then(({ data = null }) => data),
    queryKey: sessionKeys.detailAffectationHistory({ sessionId }),
  });

export type SessionProposition = PaginatedPropositions['items'][number];
export type SessionPropositionStatus = SessionProposition['content']['status'];
export type SessionPropositionLockedReason = SessionProposition['content']['lockedReason'];

const SESSION_PROPOSITIONS_PAGE_SIZE = 100;

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectSessionPropositions(data: InfiniteData<PaginatedPropositions | null>) {
  return {
    items: data.pages.filter((page) => !!page).flatMap((page) => page.items),
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

export type SessionPropositionsFilters = {
  missingEvaluation?: boolean;
  outcomes?: (PropositionOutcomeEnum | null)[];
  priorities?: (PrioriteEnum | 'null')[];
  propositionIds?: readonly string[];
  rapporteurIds?: string[];
  search?: string | null;
};

export const useInfiniteSessionPropositionsQuery = (options: {
  filters: SessionPropositionsFilters | undefined;
  sessionId: string;
  sorting: [] | [{ desc: boolean; id: NonNullable<ListPropositionsData['query']>['sortBy'] }] | undefined;
}) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: PaginatedPropositions | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (prev) => prev,
    queryFn: ({ pageParam }) => {
      return $api.sessions
        .listPropositions({
          path: { sessionId: options.sessionId },
          query: {
            limit: SESSION_PROPOSITIONS_PAGE_SIZE,
            missingEvaluation: options.filters?.missingEvaluation,
            outcomes: options.filters?.outcomes?.join(','),
            page: pageParam,
            priorities: options.filters?.priorities,
            propositionIds: options.filters?.propositionIds ? [...options.filters.propositionIds] : undefined,
            rapporteurIds: options.filters?.rapporteurIds,
            search: options.filters?.search?.trim() || undefined,
            sortBy: options.sorting?.[0]?.id,
            sortDesc: options.sorting?.[0]?.desc ? 'true' : undefined,
          },
        })
        .then(({ data = null }) => data);
    },
    queryKey: sessionKeys.listSessionPropositions(options),
    select: selectSessionPropositions,
    staleTime: 30_000,
  });

export const useSessionPropositionQuery = (options: {
  enabled: boolean;
  propositionId: string | undefined;
  sessionId: string | undefined;
}) =>
  useQuery({
    enabled: options.enabled && !!options.propositionId && !!options.sessionId,
    queryFn: async () => {
      if (!options.propositionId || !options.sessionId) return null;

      const { data } = await $api.sessions.detailProposition({
        path: { propositionId: options.propositionId, sessionId: options.sessionId },
      });

      return data ?? null;
    },
    queryKey: sessionKeys.detailSessionProposition(options),
    staleTime: 30_000,
  });

export const mapCachedPropositions =
  (mapItem: (item: SessionProposition) => SessionProposition) =>
  (old: InfiniteData<PaginatedPropositions | null> | undefined) => {
    if (!old) return old;

    return {
      ...old,
      pages: old.pages.map((page) => (page ? { ...page, items: page.items.map(mapItem) } : page)),
    };
  };

export function useAffectPropositionsRapporteursMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      affectations: readonly AffectRapporteursDto['items'][number][];
      sessionId: string;
    }): Promise<void> => {
      await $api.sessions.affectRapporteurs({
        body: { items: [...mutation.affectations] },
        path: { sessionId: mutation.sessionId },
      });
    },
    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId }),
          sessionKeys.detailAffectationHistory({ sessionId }),
          sessionKeys.countUnaffectedPropositions({ sessionId }),
          sessionKeys.propositionsStatusCounts({ sessionId }),
          sessionKeys.listCurrentlyAffectedRapporteurs({ sessionId }),
        ),
      }),
  });
}

export function useUpdateMembresDeportesMutation(propositionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { membreIds: string[]; sessionId: string }) => {
      const { data } = await $api.sessions.updateMembresDeportes({
        body: { membreIds: mutation.membreIds },
        path: { propositionId, sessionId: mutation.sessionId },
        throwOnError: true,
      });
      return data;
    },
    // each save sends the whole list of the proposition, so a later one must not overtake an earlier one
    scope: { id: `membres-deportes-${propositionId}` },
    onSuccess: ({ membresDeportes }, { sessionId }) => {
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionPropositions({ sessionId }) },
        mapCachedPropositions((proposition) =>
          proposition.id === propositionId ? { ...proposition, membresDeportes } : proposition,
        ),
      );
      queryClient.setQueryData(
        sessionKeys.detailSessionProposition({ propositionId, sessionId }),
        (old: SessionProposition | null | undefined) => (old ? { ...old, membresDeportes } : old),
      );
    },
  });
}

export function useUpdatePropositionsMembresDeportesMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      items: readonly UpdatePropositionsMembresDeportesDto['items'][number][];
    }): Promise<void> => {
      await $api.sessions.updatePropositionsMembresDeportes({
        body: { items: [...mutation.items] },
        path: { sessionId: input.sessionId },
        throwOnError: true,
      });
    },
    onSettled: (_data, _error, { items }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId: input.sessionId }),
          ...items.map(({ propositionId }) =>
            sessionKeys.detailSessionProposition({ propositionId, sessionId: input.sessionId }),
          ),
        ),
      }),
  });
}

export function useUpdatePropositionsPrioritiesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      items: readonly UpdatePropositionsPrioritiesDto['items'][number][];
      sessionId: string;
    }): Promise<void> => {
      await $api.sessions.updatePropositionsPriorities({
        body: { items: [...mutation.items] },
        path: { sessionId: mutation.sessionId },
      });
    },
    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionPropositions({ sessionId }) }),
  });
}

export function usePublishVersionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { sessionId: string }): Promise<void> => {
      await $api.sessions.publishNominationSessionAffectationsVersion({
        path: { sessionId: mutation.sessionId },
      });
    },

    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId }),
          sessionKeys.detailAffectationHistory({ sessionId }),
          ordreDuJourKeys.findOrdreDuJourPropositions({ sessionId }),
          procesVerbalKeys.all(),
        ),
      }),
  });
}

export function useAutoAffectationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: { excludedMembreIds: string[] | undefined; sessionId: string }) =>
      $api.sessions.autoAffectation({
        body: { excludedMembreIds: mutation.excludedMembreIds },
        path: { sessionId: mutation.sessionId },
      }),

    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId }),
          sessionKeys.detailAffectationHistory({ sessionId }),
          sessionKeys.countUnaffectedPropositions({ sessionId }),
          sessionKeys.propositionsStatusCounts({ sessionId }),
          sessionKeys.listCurrentlyAffectedRapporteurs({ sessionId }),
        ),
      }),
  });
}

export function useCreateNominationSessionFromLodamMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      date: string;
      dueDate?: string | null | undefined;
      file: File;
      formation: FormationEnum;
      name: string;
      observationClosingDate: string;
      posteStartDate?: string | null | undefined;
    }) => {
      const { file, ...form } = input;
      try {
        const { data = null } = await $api.sessions.createSessionFromLodam({
          body: {
            file,
            form: multipartJson(form satisfies ImportNominationSessionFromLodamXlsxDto['form']),
          },
        });
        return data;
      } catch (err) {
        if (err instanceof HttpException && err.statusCode === 400) {
          const body = await err.response.json().catch(() => null);
          if (body) throw Object.assign(new Error(), { validationErrors: body.validationErrors });
        }

        throw err;
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listGdsSessions(),
          sessionKeys.countUsersNewSessions(),
        ),
      }),
  });
}

export function useAddNominationSessionAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { files: readonly File[] | FileList; sessionId: string }) => {
      if (input.files.length === 0) return;

      await $api.sessions.uploadSessionAttachments({
        body: { files: [...input.files] },
        path: { sessionId: input.sessionId },
      });
    },
    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: sessionKeys.listSessionAttachments({ sessionId }),
      }),
  });
}

export const useRemoveNominationSessionAttachmentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (props: { fileId: string; sessionId: string }) => {
      await $api.sessions.removeSessionAttachment({
        path: { fileId: props.fileId, sessionId: props.sessionId },
      });
    },
    onSettled: async (_data, _error, { sessionId }) => {
      await queryClient.invalidateQueries({
        queryKey: sessionKeys.listSessionAttachments({ sessionId }),
      });
    },
  });
};

export function useRenameNominationSessionAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (props: { fileId: string; name: string; sessionId: string }) => {
      await $api.sessions.renameSessionAttachment({
        body: { name: props.name },
        path: { fileId: props.fileId, sessionId: props.sessionId },
      });
    },
    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionAttachments({ sessionId }) }),
  });
}

export const useListNominationSessionAttachmentsQuery = (props: { sessionId: string }) =>
  useQuery({
    placeholderData: (prev) => prev,
    queryFn: () =>
      $api.sessions
        .listNominationSessionAttachments({
          path: { sessionId: props.sessionId },
        })
        .then(({ data = null }) => data),
    queryKey: sessionKeys.listSessionAttachments({ sessionId: props.sessionId }),
  });

export const useCreateNominationSessionAttachmentUrlMutation = () =>
  useMutation({
    mutationFn: (props: { fileId: string; sessionId: string }) =>
      $api.sessions
        .createNominationSessionAttachmentUrl({
          path: { fileId: props.fileId, sessionId: props.sessionId },
        })
        .then(({ data = null }) => data),
  });

export const useAddPropositionAttachmentsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      files: readonly File[] | FileList;
      propositionId: string;
      sessionId: string;
      type: UploadPropositionAttachmentsDto['form']['type'];
    }) => {
      await $api.sessions.uploadPropositionAttachments({
        body: {
          files: [...input.files],
          form: multipartJson({ type: input.type } satisfies UploadPropositionAttachmentsDto['form']),
        },
        path: { propositionId: input.propositionId, sessionId: input.sessionId },
      });
    },
    onSuccess: (_data, { propositionId, sessionId, type }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionPropositions({ sessionId }) },
        mapCachedPropositions((item) =>
          item.id === propositionId
            ? {
                ...item,
                juridictionSheetRequired: item.juridictionSheetRequired && type !== 'FICHE_DE_JURIDICTION',
              }
            : item,
        ),
      ),
    onSettled: (_data, error, { propositionId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: sessionKeys.listPropositionAttachments({ propositionId, sessionId }),
        }),
        // refused, most likely because the proposition was figée meanwhile: let the listing say it
        error &&
          queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionPropositions({ sessionId }) }),
      ]),
  });
};

export const useRemovePropositionAttachmentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (props: { fileId: string; propositionId: string; sessionId: string }) => {
      await $api.sessions.removePropositionAttachment({
        path: { fileId: props.fileId, propositionId: props.propositionId, sessionId: props.sessionId },
      });
    },
    onSettled: async (_data, error, { fileId, propositionId, sessionId }) => {
      const attachments = queryClient.getQueryData<ListedPropositionAttachmentDto>(
        sessionKeys.listPropositionAttachments({ propositionId, sessionId }),
      );

      const sheetLeft =
        !error &&
        attachments?.items.some((item) => item.id !== fileId && item.type === 'FICHE_DE_JURIDICTION');

      // refused, nothing tells what is left on that proposition, or its last sheet gone, which may bring the
      // alert back: let the listing say it
      if (!sheetLeft) {
        await queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionPropositions({ sessionId }),
        });
      }

      await queryClient.invalidateQueries({
        queryKey: sessionKeys.listPropositionAttachments({ propositionId, sessionId }),
      });
    },
  });
};

export function useRenamePropositionAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (props: { fileId: string; name: string; propositionId: string; sessionId: string }) => {
      await $api.sessions.renamePropositionAttachment({
        body: { name: props.name },
        path: { fileId: props.fileId, propositionId: props.propositionId, sessionId: props.sessionId },
      });
    },
    onSettled: (_data, _error, { propositionId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: sessionKeys.listPropositionAttachments({ propositionId, sessionId }),
      }),
  });
}

export const useListPropositionAttachmentsQuery = (props: { propositionId: string; sessionId: string }) =>
  useQuery({
    placeholderData: (prev) => prev,
    queryFn: () =>
      $api.sessions
        .listPropositionAttachments({
          path: { propositionId: props.propositionId, sessionId: props.sessionId },
        })
        .then(({ data = null }) => data),
    queryKey: sessionKeys.listPropositionAttachments({
      propositionId: props.propositionId,
      sessionId: props.sessionId,
    }),
  });

export const useCreatePropositionAttachmentUrlMutation = () =>
  useMutation({
    mutationFn: (props: { fileId: string; propositionId: string; sessionId: string }) =>
      $api.sessions
        .createPropositionAttachmentUrl({
          path: {
            fileId: props.fileId,
            propositionId: props.propositionId,
            sessionId: props.sessionId,
          },
        })
        .then(({ data = null }) => data),
  });

export const useUpdateNominationSessionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      data: {
        date: string;
        dsjPresentationDate: string | null;
        dueDate: string | null;
        name: string;
        observationsClosingDate: string;
        posteStartDate: string | null;
      };
      sessionId: string;
    }) => {
      await $api.sessions.updateNominationSession({
        body: input.data,
        path: { sessionId: input.sessionId },
      });
    },

    onSettled: (_data, _error, { sessionId }) => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.detailSession({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
    },
  });
};

export const useDetailedNominationSessionQuery = (input: { sessionId: string | undefined }) =>
  useQuery({
    enabled: !!input.sessionId,
    queryFn: () =>
      $api.sessions
        .detailsNominationSession({
          path: { sessionId: input.sessionId! },
        })
        .then(({ data = null }) => data),
    queryKey: sessionKeys.detailSession({ sessionId: input.sessionId }),
    refetchOnMount: false,
  });

export const useSessionCommentQuery = (input: { sessionId: string }) =>
  useQuery({
    queryFn: () => $api.sessions.detailSessionComment({ path: input }).then(({ data = null }) => data),
    queryKey: sessionKeys.detailSessionComment(input),
  });

export function useWriteSessionCommentMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: { comment: string }) =>
      $api.sessions.writeSessionComment({ body: mutation, path: input }),

    onSettled: () =>
      Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: sessionKeys.detailSessionComment(input) }),
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.all() }),
      ]),
  });
}

const GDS_SESSIONS_PAGE_SIZE = 50;

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectGdsSessions(data: InfiniteData<ListedNominationSessionsDto | null>) {
  return {
    items: data.pages.flatMap((page) => page?.items ?? []),
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

export const useInfiniteGdsNominationSessionsQuery = (options: {
  filters: GdsSessionsFilters;
  sorting: GdsSessionsSorting;
}) =>
  useInfiniteQuery({
    getNextPageParam: (lastPage: ListedNominationSessionsDto | null) => lastPage?.nextPageIndex,
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: ({ pageParam }) =>
      $api.sessions
        .listSessionsOfTypeGardeDesSceaux({
          query: {
            formations: options.filters.formations,
            limit: GDS_SESSIONS_PAGE_SIZE,
            page: pageParam,
            sortBy: options.sorting[0]?.id,
            sortDesc: options.sorting[0]?.desc ? 'true' : undefined,
          },
        })
        .then(({ data = null }) => data),
    queryKey: sessionKeys.listGdsSessions(options),
    select: selectGdsSessions,
  });

export function useDefinePropositionOutcomeMutation(input: { propositionId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (props: { comment: string | null; outcome: PropositionOutcomeEnum | null }) =>
      $api.sessions.definePropositionOutcome({
        body: { comment: props.comment, outcome: props.outcome },
        path: { propositionId: input.propositionId, sessionId: input.sessionId },
      }),
    mutationKey: ['definePropositionOutcomeMutation', input],
    onSuccess: (_, { comment, outcome }) =>
      queryClient.setQueriesData(
        { queryKey: sessionKeys.listSessionPropositions({ sessionId: input.sessionId }) },
        mapCachedPropositions((item) =>
          item.id === input.propositionId
            ? {
                ...item,
                content: {
                  ...item.content,
                  outcome: outcome === null ? null : { comment, value: outcome },
                },
              }
            : item,
        ),
      ),
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId: input.sessionId }),
          sessionKeys.detailSessionProposition(input),
          sessionKeys.listPropositionAttachments(input),
          sessionKeys.countUnaffectedPropositions({ sessionId: input.sessionId }),
          sessionKeys.propositionsStatusCounts({ sessionId: input.sessionId }),
          ordreDuJourKeys.isSessionReadyForDocGeneration(input.sessionId),
          ordreDuJourKeys.findSessionDocs(input.sessionId),
          ordreDuJourKeys.findOrdreDuJourPropositions({ sessionId: input.sessionId }),
          procesVerbalKeys.all(),
          observationKeys.allPriorFollowUps(),
        ),
      }),
  });
}

export function useDefinePropositionsOutcomeMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      items: readonly { comment: string | null; propositionId: string }[];
      outcome: PropositionOutcomeEnum | null;
    }): Promise<void> => {
      await $api.sessions.definePropositionsOutcome({
        body: { items: [...mutation.items], outcome: mutation.outcome },
        path: { sessionId: input.sessionId },
      });
    },

    onSettled: (_data, _error, { items }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.listSessionPropositions({ sessionId: input.sessionId }),
          sessionKeys.countUnaffectedPropositions({ sessionId: input.sessionId }),
          sessionKeys.propositionsStatusCounts({ sessionId: input.sessionId }),
          ordreDuJourKeys.isSessionReadyForDocGeneration(input.sessionId),
          ordreDuJourKeys.findSessionDocs(input.sessionId),
          ordreDuJourKeys.findOrdreDuJourPropositions({ sessionId: input.sessionId }),
          procesVerbalKeys.all(),
          observationKeys.allPriorFollowUps(),
          ...items.flatMap(({ propositionId }) => [
            sessionKeys.detailSessionProposition({ propositionId, sessionId: input.sessionId }),
            sessionKeys.listPropositionAttachments({ propositionId, sessionId: input.sessionId }),
          ]),
        ),
      }),
  });
}

export const useLolfiMagistratUrlQuery = (input: { propositionId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.sessions.getLolfiMagistratUrl({ path: input });
      return data ?? null;
    },
    queryKey: sessionKeys.lolfiMagistratUrl(input),
  });

export const getListCurrentlyAffectedRapporteursQueryOptions = (options: { sessionId: string }) =>
  ({
    queryFn: async () => {
      const { data } = await $api.sessions.listCurrentlyAffectedRapporteurs({
        path: { sessionId: options.sessionId },
      });
      return data ?? null;
    },
    queryKey: sessionKeys.listCurrentlyAffectedRapporteurs(options),
  }) as const;

export const useCountUnaffectedPropositionsQuery = (options: { enabled?: boolean; sessionId: string }) =>
  useQuery({
    enabled: options.enabled,
    queryFn: async () => {
      const { data } = await $api.sessions.countUnaffectedPropositions({
        path: { sessionId: options.sessionId },
      });

      return data ?? null;
    },
    queryKey: sessionKeys.countUnaffectedPropositions(options),
  });

export const useListPropositionsAsExcelMutation = () =>
  useMutation({
    mutationFn: async (options: { sessionId: string }): Promise<void> => {
      const { data, response } = await $api.sessions.listPropositionsAsExcel({
        parseAs: 'blob',
        path: { sessionId: options.sessionId },
      });

      saveBlob(data as Blob, fileNameFromResponse(response, 'dossiers.xlsx'));
    },
  });

export const useListMissingEvaluationsAsExcelMutation = () =>
  useMutation({
    mutationFn: async (options: { sessionId: string }): Promise<void> => {
      const { data, response } = await $api.sessions.listMissingEvaluationsAsExcel({
        parseAs: 'blob',
        path: { sessionId: options.sessionId },
      });

      saveBlob(data as Blob, fileNameFromResponse(response, 'evaluations-manquantes.xlsx'));
    },
  });

export const usePropositionsStatusCountsQuery = (options: { sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.sessions.countPropositionsByStatus({
        path: { sessionId: options.sessionId },
        priority: 'low',
      });
      return data ?? null;
    },
    queryKey: sessionKeys.propositionsStatusCounts(options),
  });

export const useCountUsersNewSessionsQuery = () =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.sessions.countUsersNewSessions({ priority: 'low' });
      return data ?? null;
    },
    queryKey: sessionKeys.countUsersNewSessions(),
    staleTime: 600_000,
  });

export function useValidateSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: { sessionId: string; userId: string }) =>
      $api.sessions.validateSession({ path: { sessionId: mutation.sessionId } }),

    onSettled: (_data, _error, { sessionId }) =>
      queryClient.invalidateQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.detailSession({ sessionId }),
          sessionKeys.countUsersNewSessions(),
        ),
      }),
  });
}

export function usePropositionsAlertMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { propositionId: string }) =>
      $api.sessions.hidePropositionAlert({
        path: { propositionId: mutation.propositionId, sessionId: input.sessionId },
      }),
    onSettled: (_data, error, { propositionId }) => {
      const queryKey = sessionKeys.listSessionPropositions({ sessionId: input.sessionId });
      // refused, most likely because the proposition was figée meanwhile: let the listing say it
      if (error) return queryClient.invalidateQueries({ queryKey });

      queryClient.setQueriesData(
        { queryKey },
        mapCachedPropositions((item) =>
          item.id === propositionId ? { ...item, juridictionSheetRequired: false } : item,
        ),
      );
    },
  });
}

export function useArchiveNominationSessionMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => $api.sessions.archiveSession({ path: { sessionId: input.sessionId } }),
    onSettled: () => {
      const isSession = doesQueryKey.matchesAny(sessionKeys.detailSession({ sessionId: input.sessionId }));
      // archiving freezes every view of the session (propositions, auditions, observations, synthèses, documents),
      // whose queries are spread across the query files: only the displayed ones refetch, without delaying the toast
      void queryClient.invalidateQueries({ predicate: (query) => !isSession(query) });
      // the banner and the read-only actions come with the reloaded session
      return queryClient.invalidateQueries({ predicate: isSession });
    },
  });
}

export function useDeleteNominationSessionMutation(input: { sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => $api.sessions.deleteNominationSession({ path: { sessionId: input.sessionId } }),
    onSuccess: () =>
      queryClient.removeQueries({
        predicate: doesQueryKey.matchesAny(
          sessionKeys.countUnaffectedPropositions({ sessionId: input.sessionId }),
          sessionKeys.detailAffectationHistory({ sessionId: input.sessionId }),
          sessionKeys.detailSession({ sessionId: input.sessionId }),
          sessionKeys.listCurrentlyAffectedRapporteurs({ sessionId: input.sessionId }),
          sessionKeys.listSessionAttachments({ sessionId: input.sessionId }),
          sessionKeys.listSessionPropositions({ sessionId: input.sessionId }),
          sessionKeys.lolfiMagistratUrl({ sessionId: input.sessionId }),
          sessionKeys.propositionsStatusCounts({ sessionId: input.sessionId }),
        ),
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionKeys.countUsersNewSessions() }),
  });
}
