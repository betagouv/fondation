import {
  type InfiniteData,
  partialMatchKey,
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { dateOnlyToIso, type PlainDateOnly } from '@/utils/date-only.util';
import { fileNameFromResponse, saveBlob } from '@/utils/file.utils';
import { isNotFound } from '@/utils/http-exception';
import { multipartJson } from '@/utils/multipart-json';
import { withValidationError } from '@/utils/validation-error';
import * as $api from '@api/sdk';
import type {
  AddAppelACandidaturesAttachmentsDto,
  ChangeAppelACandidaturesDocumentDestinatairesDto,
  CreateAppelACandidaturesDto,
  GenerateAppelACandidaturesDocumentDto,
  ListAppelsACandidaturesData,
  ListedCandidaturesDto,
  ListedAppelACandidaturesAttachmentsDto,
  ListedAppelACandidaturesPostesDto,
  ListedAppelsACandidaturesDto,
  UpdateAppelACandidaturesDocumentDto,
  UpdateAppelACandidaturesDto,
} from '@api/types';

import { VIVIERS_QUERY_KEY } from './veille-des-postes.queries';

export type AppelACandidatures = ListedAppelsACandidaturesDto['items'][number];
export type AppelACandidaturesAttachment = ListedAppelACandidaturesAttachmentsDto['items'][number];
export type AppelACandidaturesAttachmentType = AddAppelACandidaturesAttachmentsDto['form']['type'];
export type AppelACandidaturesPosteGroup = ListedAppelACandidaturesPostesDto['groups'][number];
export type AppelACandidaturesPoste = AppelACandidaturesPosteGroup['postes'][number];
export type PosteCandidature = ListedCandidaturesDto['items'][number];
export type CandidatureStatus = PosteCandidature['status']['id'];
export const LISTED_CANDIDATURE_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'CLOSED',
  'ALL',
] as const satisfies readonly (CandidatureStatus | 'ALL')[];
export type ListedCandidatureStatus = (typeof LISTED_CANDIDATURE_STATUSES)[number];
export type AppelsACandidaturesPeriod = ListAppelsACandidaturesData['query']['period'];
export type AppelACandidaturesStatus = AppelACandidatures['status']['id'];
export type AppelACandidaturesType = AppelACandidatures['type']['id'];
export type AppelsACandidaturesSorting =
  | []
  | [{ desc: boolean; id: NonNullable<ListAppelsACandidaturesData['query']['sortBy']> }];
type AppelsACandidaturesList = {
  period: AppelsACandidaturesPeriod;
  sorting: AppelsACandidaturesSorting;
  statuses: AppelACandidaturesStatus[];
  types: AppelACandidaturesType[];
  years: string[];
};

const APPELS_A_CANDIDATURES_PAGE_SIZE = 20;
const POSTE_CANDIDATURES_PAGE_SIZE = 20;

export function defaultAppelsACandidaturesYears(): string[] {
  return [String(new Date().getFullYear())];
}

export const APPELS_A_CANDIDATURES_DEFAULT_SORTING: AppelsACandidaturesSorting = [
  { desc: true, id: 'createdOn' },
];

export function useAppelsACandidaturesCountQuery(period: AppelsACandidaturesPeriod) {
  return useAppelsACandidaturesQuery({
    period,
    sorting: APPELS_A_CANDIDATURES_DEFAULT_SORTING,
    statuses: [],
    types: [],
    years: defaultAppelsACandidaturesYears(),
  }).data?.totalCount;
}

// the postes and their candidatures sit under the details of their appel: a change of its targets changes its postes
const appelsACandidaturesKeys = {
  attachmentsOf: (appelId: string) => ['appelsACandidatures', 'details', appelId, 'attachments'] as const,
  candidatureOf: (appelId: string, candidatureId: string) =>
    ['appelsACandidatures', 'details', appelId, 'candidature', candidatureId] as const,
  candidaturesOf: (appelId: string, posteId: string) =>
    ['appelsACandidatures', 'details', appelId, 'candidatures', posteId] as const,
  candidaturesOfAppel: (appelId: string) =>
    ['appelsACandidatures', 'details', appelId, 'candidatures'] as const,
  details: () => ['appelsACandidatures', 'details'] as const,
  detailsOf: (appelId: string) => ['appelsACandidatures', 'details', appelId] as const,
  documentHtmlOf: (appelId: string) => ['appelsACandidatures', 'document', appelId, 'html'] as const,
  documentOf: (appelId: string) => ['appelsACandidatures', 'document', appelId] as const,
  documents: () => ['appelsACandidatures', 'document'] as const,
  form: () => ['appelsACandidatures', 'form'] as const,
  list: () => ['appelsACandidatures', 'list'] as const,
  listOf: (props: AppelsACandidaturesList) => ['appelsACandidatures', 'list', props] as const,
  postesOf: (appelId: string) => ['appelsACandidatures', 'details', appelId, 'postes'] as const,
};

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectAppelsACandidatures(data: InfiniteData<ListedAppelsACandidaturesDto>) {
  return {
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
    types: data.pages.at(-1)?.types ?? [],
    years: data.pages.at(-1)?.years ?? [],
  };
}

export function useAppelsACandidaturesQuery(props: AppelsACandidaturesList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.appelsACandidatures.listAppelsACandidatures({
        query: {
          limit: APPELS_A_CANDIDATURES_PAGE_SIZE,
          page: pageParam,
          period: props.period,
          sortBy: props.sorting[0]?.id,
          sortDesc: props.sorting[0]?.desc ? 'true' : undefined,
          statuses: props.statuses,
          types: props.types,
          years: props.years,
        },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.listOf(props),
    select: selectAppelsACandidatures,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
  });
}

export function useAppelACandidaturesQuery(appelId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.findAppelACandidatures({
        path: { appelId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.detailsOf(appelId),
  });
}

export function useAppelACandidaturesPostesQuery(appelId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.listAppelACandidaturesPostes({
        path: { appelId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.postesOf(appelId),
  });
}

export function useAppelACandidaturesAttachmentsQuery(appelId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.listAppelACandidaturesAttachments({
        path: { appelId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.attachmentsOf(appelId),
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectPosteCandidatures(data: InfiniteData<ListedCandidaturesDto>) {
  return {
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** the poste id goes as served: the SDK encodes the double spaces of a juridiction code, which a trim would break */
export function usePosteCandidaturesQuery(props: {
  appelId: string;
  posteId: string;
  status: ListedCandidatureStatus;
}) {
  const { appelId, posteId, status } = props;
  const posteKey = appelsACandidaturesKeys.candidaturesOf(appelId, posteId);
  return useInfiniteQuery({
    initialPageParam: 1,
    // the counts of the tabs hold from one status to the next but not for another poste
    placeholderData: (previous, previousQuery) =>
      previousQuery && partialMatchKey(previousQuery.queryKey, posteKey) ? previous : undefined,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.appelsACandidatures.listCandidatures({
        path: { appelId },
        query: {
          limit: POSTE_CANDIDATURES_PAGE_SIZE,
          page: pageParam,
          posteId,
          status: status === 'ALL' ? undefined : status,
        },
        throwOnError: true,
      });
      return data;
    },
    queryKey: [...posteKey, status] as const,
    select: selectPosteCandidatures,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
  });
}

function candidatureQuery(props: { appelId: string; candidatureId: string }) {
  const { appelId, candidatureId } = props;
  return queryOptions({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.findCandidature({
        path: { appelId, candidatureId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.candidatureOf(appelId, candidatureId),
  });
}

export function useCandidatureQuery(props: { appelId: string; candidatureId: string }) {
  return useQuery(candidatureQuery(props));
}

export function useCandidatureStatusQuery(props: { appelId: string; candidatureId: string | null }) {
  return useQuery({
    ...candidatureQuery({ appelId: props.appelId, candidatureId: props.candidatureId ?? '' }),
    enabled: props.candidatureId !== null,
    select: (candidature) => candidature.status.id,
  });
}

export const useListCandidaturesAsExcelMutation = () =>
  useMutation({
    mutationFn: async (props: { appelId: string }): Promise<void> => {
      const { data, response } = await $api.appelsACandidatures.listCandidaturesAsExcel({
        parseAs: 'blob',
        path: props,
      });
      saveBlob(data as Blob, fileNameFromResponse(response, 'candidatures.xlsx'));
    },
  });

/** the API answers 404 to an attachment a newer version of the candidature removed as to a file lost in storage */
export class CandidatureAttachmentRemovedError extends Error {}

export function useDownloadCandidatureAttachmentMutation() {
  const queryClient = useQueryClient();

  // the candidature reloaded tells which of the two a 404 is: a failed reload leaves the 404 to the support
  async function isAttachmentRemoved(options: { appelId: string; candidatureId: string }) {
    return queryClient.fetchQuery(candidatureQuery(options)).then(
      (candidature) => candidature.attachment === null,
      () => false,
    );
  }

  return useMutation({
    mutationFn: async (options: { appelId: string; candidatureId: string; name: string }): Promise<void> => {
      const { data, response } = await $api.appelsACandidatures
        .findCandidatureAttachment({
          parseAs: 'blob',
          path: { appelId: options.appelId, candidatureId: options.candidatureId },
        })
        .catch(async (error: unknown) => {
          throw isNotFound(error) && (await isAttachmentRemoved(options))
            ? new CandidatureAttachmentRemovedError()
            : error;
        });

      // the name of the file sent, which a newer version of the candidature may have replaced since the panel opened
      saveBlob(data as Blob, fileNameFromResponse(response, options.name));
    },
    onSettled: (_data, _error, options) =>
      queryClient.invalidateQueries({
        queryKey: appelsACandidaturesKeys.candidatureOf(options.appelId, options.candidatureId),
      }),
  });
}

export function useWriteCandidatureSgCommentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ comment, ...path }: { appelId: string; candidatureId: string; comment: string }) => {
      await $api.appelsACandidatures.writeCandidatureSgComment({
        body: { comment },
        path,
        throwOnError: true,
      });
    },
    onSettled: (_data, _error, { appelId, candidatureId }) => {
      void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.candidaturesOfAppel(appelId) });
      void queryClient.invalidateQueries({ queryKey: VIVIERS_QUERY_KEY });
      return queryClient.invalidateQueries({
        queryKey: appelsACandidaturesKeys.candidatureOf(appelId, candidatureId),
      });
    },
  });
}

export function useAppelACandidaturesFormQuery() {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.findAppelACandidaturesForm({ throwOnError: true });
      return data;
    },
    queryKey: appelsACandidaturesKeys.form(),
  });
}

/** not awaited: the callbacks of a row would wait for a refreshed list that may no longer hold it */
function useInvalidatingAppels() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.list() });
    void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.details() });
    // a change of the appel sends its validated document back to draft
    void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.documents() });
    // an appel and its document change the profiled postes the form offers
    void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.form() });
  };
}

export function useCreateAppelACandidaturesMutation() {
  return useMutation({
    mutationFn: (body: CreateAppelACandidaturesDto) =>
      withValidationError(async () => {
        const { data } = await $api.appelsACandidatures.createAppelACandidatures({
          body,
          throwOnError: true,
        });
        return data;
      }),
    onSettled: useInvalidatingAppels(),
  });
}

export function useUpdateAppelACandidaturesMutation() {
  return useMutation({
    mutationFn: ({ appelId, body }: { appelId: string; body: UpdateAppelACandidaturesDto }) =>
      withValidationError(() =>
        $api.appelsACandidatures.updateAppelACandidatures({ body, path: { appelId }, throwOnError: true }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useDeleteAppelACandidaturesMutation() {
  return useMutation({
    mutationFn: (appelId: string) =>
      withValidationError(() =>
        $api.appelsACandidatures.deleteAppelACandidatures({ path: { appelId }, throwOnError: true }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useWithdrawPosteProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (posteProfileId: string) =>
      withValidationError(() =>
        $api.appelsACandidatures.withdrawPosteProfile({ path: { posteProfileId }, throwOnError: true }),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.form() }),
  });
}

export function useRestorePosteProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (posteProfileId: string) =>
      withValidationError(() =>
        $api.appelsACandidatures.restorePosteProfile({ path: { posteProfileId }, throwOnError: true }),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: appelsACandidaturesKeys.form() }),
  });
}

export function useAppelACandidaturesDocumentQuery(appelId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.findAppelACandidaturesDocument({
        path: { appelId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: appelsACandidaturesKeys.documentOf(appelId),
  });
}

export function useAppelACandidaturesDocumentHtmlQuery(appelId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.appelsACandidatures.findAppelACandidaturesDocumentHtml({
        path: { appelId },
        throwOnError: true,
      });
      return data as string;
    },
    queryKey: appelsACandidaturesKeys.documentHtmlOf(appelId),
  });
}

export function useGenerateAppelACandidaturesDocumentMutation(appelId: string) {
  return useMutation({
    mutationFn: (body: GenerateAppelACandidaturesDocumentDto) =>
      withValidationError(() =>
        $api.appelsACandidatures.generateAppelACandidaturesDocument({
          body,
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useUpdateAppelACandidaturesDocumentMutation(appelId: string) {
  return useMutation({
    mutationFn: (body: UpdateAppelACandidaturesDocumentDto) =>
      withValidationError(() =>
        $api.appelsACandidatures.updateAppelACandidaturesDocument({
          body,
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useChangeAppelACandidaturesDocumentDestinatairesMutation(appelId: string) {
  return useMutation({
    mutationFn: (body: ChangeAppelACandidaturesDocumentDestinatairesDto) =>
      withValidationError(() =>
        $api.appelsACandidatures.changeAppelACandidaturesDocumentDestinataires({
          body,
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useUpdateAppelACandidaturesDocumentTextMutation(appelId: string) {
  return useMutation({
    mutationFn: (html: string | null) =>
      withValidationError(() =>
        html === null
          ? $api.appelsACandidatures.resetAppelACandidaturesDocumentText({
              path: { appelId },
              throwOnError: true,
            })
          : $api.appelsACandidatures.updateAppelACandidaturesDocumentText({
              body: { html: new Blob([html], { type: 'text/html' }) },
              path: { appelId },
              throwOnError: true,
            }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useValidateAppelACandidaturesDocumentMutation(appelId: string) {
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.appelsACandidatures.validateAppelACandidaturesDocument({
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function usePublishAppelACandidaturesMutation(appelId: string) {
  return useMutation({
    mutationFn: (publication: { deadline: PlainDateOnly; publishedOn: PlainDateOnly }) =>
      withValidationError(() =>
        $api.appelsACandidatures.publishAppelACandidatures({
          body: {
            deadline: dateOnlyToIso(publication.deadline),
            publishedOn: dateOnlyToIso(publication.publishedOn),
          },
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useDeleteAppelACandidaturesDocumentMutation(appelId: string) {
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.appelsACandidatures.deleteAppelACandidaturesDocument({
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useAddAppelACandidaturesAttachmentsMutation(appelId: string) {
  return useMutation({
    mutationFn: (input: {
      files: readonly File[];
      replacedFileId: string | null;
      type: AppelACandidaturesAttachmentType;
    }) =>
      withValidationError(() =>
        $api.appelsACandidatures.addAppelACandidaturesAttachments({
          body: {
            files: [...input.files],
            form: multipartJson({
              replacedFileId: input.replacedFileId,
              type: input.type,
            } satisfies AddAppelACandidaturesAttachmentsDto['form']),
          },
          path: { appelId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useOpenAppelACandidaturesAttachmentMutation() {
  return useMutation({
    mutationFn: async (path: { appelId: string; fileId: string }): Promise<string> => {
      const { data } = await $api.appelsACandidatures.openAppelACandidaturesAttachment({
        path,
        throwOnError: true,
      });
      return data.url;
    },
  });
}

export function useRemoveAppelACandidaturesAttachmentMutation(appelId: string) {
  return useMutation({
    mutationFn: ({ fileId, signed }: { fileId: string; signed: boolean }) =>
      withValidationError(() =>
        (signed
          ? $api.appelsACandidatures.removeAppelACandidaturesSignedDocument
          : $api.appelsACandidatures.removeAppelACandidaturesAttachment)({
          path: { appelId, fileId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}

export function useRenameAppelACandidaturesAttachmentMutation(appelId: string) {
  return useMutation({
    mutationFn: ({ fileId, name }: { fileId: string; name: string }) =>
      withValidationError(() =>
        $api.appelsACandidatures.renameAppelACandidaturesAttachment({
          body: { name },
          path: { appelId, fileId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAppels(),
  });
}
