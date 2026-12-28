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
  AddCallForApplicationsAttachmentsDto,
  ChangeCallForApplicationsDocumentRecipientsDto,
  CreateCallForApplicationsDto,
  GenerateCallForApplicationsDocumentDto,
  ListCallsForApplicationsData,
  ListedApplicationsDto,
  ListedCallForApplicationsAttachmentsDto,
  ListedCallForApplicationsPostsDto,
  ListedCallsForApplicationsDto,
  UpdateCallForApplicationsDocumentDto,
  UpdateCallForApplicationsDto,
} from '@api/types';

export type CallForApplications = ListedCallsForApplicationsDto['items'][number];
export type CallForApplicationsAttachment = ListedCallForApplicationsAttachmentsDto['items'][number];
export type CallForApplicationsAttachmentType = AddCallForApplicationsAttachmentsDto['form']['type'];
export type CallForApplicationsPostGroup = ListedCallForApplicationsPostsDto['groups'][number];
export type CallForApplicationsPost = CallForApplicationsPostGroup['posts'][number];
export type PostApplication = ListedApplicationsDto['items'][number];
export type ApplicationStatus = PostApplication['status']['id'];
export const LISTED_APPLICATION_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'CLOSED',
  'ALL',
] as const satisfies readonly (ApplicationStatus | 'ALL')[];
export type ListedApplicationStatus = (typeof LISTED_APPLICATION_STATUSES)[number];
export type CallsForApplicationsPeriod = ListCallsForApplicationsData['query']['period'];
export type CallForApplicationsStatus = CallForApplications['status']['id'];
export type CallForApplicationsType = CallForApplications['type']['id'];
export type CallsForApplicationsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<ListCallsForApplicationsData['query']['sortBy']> }];
type CallsForApplicationsList = {
  period: CallsForApplicationsPeriod;
  sorting: CallsForApplicationsSorting;
  statuses: CallForApplicationsStatus[];
  types: CallForApplicationsType[];
  years: string[];
};

const CALLS_FOR_APPLICATIONS_PAGE_SIZE = 20;
const POST_APPLICATIONS_PAGE_SIZE = 20;

export function defaultCallsForApplicationsYears(): string[] {
  return [String(new Date().getFullYear())];
}

export const CALLS_FOR_APPLICATIONS_DEFAULT_SORTING: CallsForApplicationsSorting = [
  { desc: true, id: 'createdOn' },
];

export function useCallsForApplicationsCountQuery(period: CallsForApplicationsPeriod) {
  return useCallsForApplicationsQuery({
    period,
    sorting: CALLS_FOR_APPLICATIONS_DEFAULT_SORTING,
    statuses: [],
    types: [],
    years: defaultCallsForApplicationsYears(),
  }).data?.totalCount;
}

// the posts and their applications sit under the details of their call: a change of its targets changes its posts
const callsForApplicationsKeys = {
  applicationOf: (callId: string, applicationId: string) =>
    ['callsForApplications', 'details', callId, 'application', applicationId] as const,
  /** a prefix: the status listed completes it */
  applicationsOf: (callId: string, postId: string) =>
    ['callsForApplications', 'details', callId, 'applications', postId] as const,
  attachmentsOf: (callId: string) => ['callsForApplications', 'details', callId, 'attachments'] as const,
  details: () => ['callsForApplications', 'details'] as const,
  detailsOf: (callId: string) => ['callsForApplications', 'details', callId] as const,
  documentHtmlOf: (callId: string) => ['callsForApplications', 'document', callId, 'html'] as const,
  documentOf: (callId: string) => ['callsForApplications', 'document', callId] as const,
  documents: () => ['callsForApplications', 'document'] as const,
  form: () => ['callsForApplications', 'form'] as const,
  list: () => ['callsForApplications', 'list'] as const,
  listOf: (props: CallsForApplicationsList) => ['callsForApplications', 'list', props] as const,
  postsOf: (callId: string) => ['callsForApplications', 'details', callId, 'posts'] as const,
};

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCallsForApplications(data: InfiniteData<ListedCallsForApplicationsDto>) {
  return {
    items: data.pages.flatMap((page) => page.items),
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
    statuses: data.pages.at(-1)?.statuses ?? [],
    types: data.pages.at(-1)?.types ?? [],
    years: data.pages.at(-1)?.years ?? [],
  };
}

export function useCallsForApplicationsQuery(props: CallsForApplicationsList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    // the rows stay while a filter changes rather than giving way to the loader
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.callsForApplications.listCallsForApplications({
        query: {
          limit: CALLS_FOR_APPLICATIONS_PAGE_SIZE,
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
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: callsForApplicationsKeys.listOf(props),
    select: selectCallsForApplications,
  });
}

export function useCallForApplicationsQuery(callId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.findCallForApplications({
        path: { callId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: callsForApplicationsKeys.detailsOf(callId),
  });
}

export function useCallForApplicationsPostsQuery(callId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.listCallForApplicationsPosts({
        path: { callId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: callsForApplicationsKeys.postsOf(callId),
  });
}

export function useCallForApplicationsAttachmentsQuery(callId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.listCallForApplicationsAttachments({
        path: { callId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: callsForApplicationsKeys.attachmentsOf(callId),
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectPostApplications(data: InfiniteData<ListedApplicationsDto>) {
  return {
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** the post id goes as served: the SDK encodes the double spaces of a juridiction code, which a trim would break */
export function usePostApplicationsQuery(props: {
  callId: string;
  postId: string;
  status: ListedApplicationStatus;
}) {
  const { callId, postId, status } = props;
  const postKey = callsForApplicationsKeys.applicationsOf(callId, postId);
  return useInfiniteQuery({
    initialPageParam: 1,
    // the counts of the tabs hold from one status to the next but not for another post
    placeholderData: (previous, previousQuery) =>
      previousQuery && partialMatchKey(previousQuery.queryKey, postKey) ? previous : undefined,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.callsForApplications.listApplications({
        path: { callId },
        query: {
          limit: POST_APPLICATIONS_PAGE_SIZE,
          page: pageParam,
          postId,
          status: status === 'ALL' ? undefined : status,
        },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: [...postKey, status] as const,
    select: selectPostApplications,
  });
}

function applicationQuery(props: { applicationId: string; callId: string }) {
  const { applicationId, callId } = props;
  return queryOptions({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.findApplication({
        path: { applicationId, callId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: callsForApplicationsKeys.applicationOf(callId, applicationId),
  });
}

export function useApplicationQuery(props: { applicationId: string; callId: string }) {
  return useQuery(applicationQuery(props));
}

export function useApplicationStatusQuery(props: { applicationId: string | null; callId: string }) {
  return useQuery({
    ...applicationQuery({ applicationId: props.applicationId ?? '', callId: props.callId }),
    enabled: props.applicationId !== null,
    select: (application) => application.status.id,
  });
}

export const useListApplicationsAsExcelMutation = () =>
  useMutation({
    mutationFn: async (props: { callId: string }): Promise<void> => {
      const { data, response } = await $api.callsForApplications.listApplicationsAsExcel({
        parseAs: 'blob',
        path: props,
      });
      saveBlob(data as Blob, fileNameFromResponse(response, 'candidatures.xlsx'));
    },
  });

/** the API answers 404 to an attachment a newer version of the application removed as to a file lost in storage */
export class ApplicationAttachmentRemovedError extends Error {}

export function useDownloadApplicationAttachmentMutation() {
  const queryClient = useQueryClient();

  // the application reloaded tells which of the two a 404 is: a failed reload leaves the 404 to the support
  async function isAttachmentRemoved(options: { applicationId: string; callId: string }) {
    return queryClient.fetchQuery(applicationQuery(options)).then(
      (application) => application.attachment === null,
      () => false,
    );
  }

  return useMutation({
    mutationFn: async (options: { applicationId: string; callId: string; name: string }): Promise<void> => {
      const { data, response } = await $api.callsForApplications
        .findApplicationAttachment({
          parseAs: 'blob',
          path: { applicationId: options.applicationId, callId: options.callId },
        })
        .catch(async (error: unknown) => {
          throw isNotFound(error) && (await isAttachmentRemoved(options))
            ? new ApplicationAttachmentRemovedError()
            : error;
        });

      // the name of the file sent, which a newer version of the application may have replaced since the panel opened
      saveBlob(data as Blob, fileNameFromResponse(response, options.name));
    },
    // a new version of the application may have replaced or removed the attachment meanwhile
    onSettled: (_data, _error, options) =>
      queryClient.invalidateQueries({
        queryKey: callsForApplicationsKeys.applicationOf(options.callId, options.applicationId),
      }),
  });
}

export function useCallForApplicationsFormQuery() {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
      return data;
    },
    queryKey: callsForApplicationsKeys.form(),
  });
}

/** not awaited: the callbacks of a row would wait for a refreshed list that may no longer hold it */
function useInvalidatingCalls() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.list() });
    void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.details() });
    // a change of the call sends its validated document back to draft
    void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.documents() });
    // a call and its document change the profiled posts the form offers
    void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.form() });
  };
}

export function useCreateCallForApplicationsMutation() {
  return useMutation({
    mutationFn: (body: CreateCallForApplicationsDto) =>
      withValidationError(async () => {
        const { data } = await $api.callsForApplications.createCallForApplications({
          body,
          throwOnError: true,
        });
        return data;
      }),
    onSettled: useInvalidatingCalls(),
  });
}

export function useUpdateCallForApplicationsMutation() {
  return useMutation({
    mutationFn: ({ body, callId }: { body: UpdateCallForApplicationsDto; callId: string }) =>
      withValidationError(() =>
        $api.callsForApplications.updateCallForApplications({ body, path: { callId }, throwOnError: true }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useDeleteCallForApplicationsMutation() {
  return useMutation({
    mutationFn: (callId: string) =>
      withValidationError(() =>
        $api.callsForApplications.deleteCallForApplications({ path: { callId }, throwOnError: true }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useWithdrawProfiledPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profiledPostId: string) =>
      withValidationError(() =>
        $api.callsForApplications.withdrawProfiledPost({ path: { profiledPostId }, throwOnError: true }),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.form() }),
  });
}

export function useRestoreProfiledPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profiledPostId: string) =>
      withValidationError(() =>
        $api.callsForApplications.restoreProfiledPost({ path: { profiledPostId }, throwOnError: true }),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: callsForApplicationsKeys.form() }),
  });
}

export function useCallForApplicationsDocumentQuery(callId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.findCallForApplicationsDocument({
        path: { callId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: callsForApplicationsKeys.documentOf(callId),
  });
}

export function useCallForApplicationsDocumentHtmlQuery(callId: string) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.callsForApplications.findCallForApplicationsDocumentHtml({
        path: { callId },
        throwOnError: true,
      });
      return data as string;
    },
    queryKey: callsForApplicationsKeys.documentHtmlOf(callId),
  });
}

export function useGenerateCallForApplicationsDocumentMutation(callId: string) {
  return useMutation({
    mutationFn: (body: GenerateCallForApplicationsDocumentDto) =>
      withValidationError(() =>
        $api.callsForApplications.generateCallForApplicationsDocument({
          body,
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useUpdateCallForApplicationsDocumentMutation(callId: string) {
  return useMutation({
    mutationFn: (body: UpdateCallForApplicationsDocumentDto) =>
      withValidationError(() =>
        $api.callsForApplications.updateCallForApplicationsDocument({
          body,
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useChangeCallForApplicationsDocumentRecipientsMutation(callId: string) {
  return useMutation({
    mutationFn: (body: ChangeCallForApplicationsDocumentRecipientsDto) =>
      withValidationError(() =>
        $api.callsForApplications.changeCallForApplicationsDocumentRecipients({
          body,
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

/** null follows the call again */
export function useUpdateCallForApplicationsDocumentTextMutation(callId: string) {
  return useMutation({
    mutationFn: (html: string | null) =>
      withValidationError(() =>
        html === null
          ? $api.callsForApplications.resetCallForApplicationsDocumentText({
              path: { callId },
              throwOnError: true,
            })
          : $api.callsForApplications.updateCallForApplicationsDocumentText({
              body: { html: new Blob([html], { type: 'text/html' }) },
              path: { callId },
              throwOnError: true,
            }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useValidateCallForApplicationsDocumentMutation(callId: string) {
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.callsForApplications.validateCallForApplicationsDocument({
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function usePublishCallForApplicationsMutation(callId: string) {
  return useMutation({
    mutationFn: (publication: { deadline: PlainDateOnly; publishedOn: PlainDateOnly }) =>
      withValidationError(() =>
        $api.callsForApplications.publishCallForApplications({
          body: {
            deadline: dateOnlyToIso(publication.deadline),
            publishedOn: dateOnlyToIso(publication.publishedOn),
          },
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useDeleteCallForApplicationsDocumentMutation(callId: string) {
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.callsForApplications.deleteCallForApplicationsDocument({
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useAddCallForApplicationsAttachmentsMutation(callId: string) {
  return useMutation({
    mutationFn: (input: {
      files: readonly File[];
      replacedFileId: string | null;
      type: CallForApplicationsAttachmentType;
    }) =>
      withValidationError(() =>
        $api.callsForApplications.addCallForApplicationsAttachments({
          body: {
            files: [...input.files],
            form: multipartJson({
              replacedFileId: input.replacedFileId,
              type: input.type,
            } satisfies AddCallForApplicationsAttachmentsDto['form']),
          },
          path: { callId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useOpenCallForApplicationsAttachmentMutation() {
  return useMutation({
    mutationFn: async (path: { callId: string; fileId: string }): Promise<string> => {
      const { data } = await $api.callsForApplications.openCallForApplicationsAttachment({
        path,
        throwOnError: true,
      });
      return data.url;
    },
  });
}

export function useRemoveCallForApplicationsAttachmentMutation(callId: string) {
  return useMutation({
    mutationFn: ({ fileId, signed }: { fileId: string; signed: boolean }) =>
      withValidationError(() =>
        (signed
          ? $api.callsForApplications.removeCallForApplicationsSignedDocument
          : $api.callsForApplications.removeCallForApplicationsAttachment)({
          path: { callId, fileId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}

export function useRenameCallForApplicationsAttachmentMutation(callId: string) {
  return useMutation({
    mutationFn: ({ fileId, name }: { fileId: string; name: string }) =>
      withValidationError(() =>
        $api.callsForApplications.renameCallForApplicationsAttachment({
          body: { name },
          path: { callId, fileId },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingCalls(),
  });
}
