import {
  type MutationCache,
  type MutationState,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { ReportStatusEnum } from '@/shared/enums/report-status.enum';
import { failureOf, isPassingFailure } from '@/shared/hooks/useRequestFailure';
import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { AttachFilesData, DetailedReportDto } from '@api/types';

import { memberKeys } from './members.queries';

export const reportKeys = {
  reportById: (props: { reportId: string }) => ['report', props.reportId],
  myReport: (props: { nominationFileId: string }) => ['report', 'mine', props.nominationFileId],
};

export const useMyReportQuery = (props: {
  enabled: boolean;
  nominationFileId: string;
  sessionId: string;
  userId: string | undefined;
}) =>
  useQuery({
    enabled: props.enabled && !!props.userId,
    queryFn: async () => {
      const { data } = await $api.members.searchNominationFileMembersReport({
        path: {
          nominationFileId: props.nominationFileId,
          sessionId: props.sessionId,
          userId: props.userId ?? '',
        },
      });
      return data?.report ?? null;
    },
    queryKey: reportKeys.myReport({ nominationFileId: props.nominationFileId }),
  });

export const useGenerateReportAttachmentUrlMutation = () =>
  useMutation({
    mutationFn: async (path: { fileId: string; reportId: string }): Promise<string> => {
      const { data } = await $api.reports.getAttachmentUrl({ path });
      if (!data) throw new Error(`no public url for ${path.fileId}`);

      return data.url;
    },
  });

export const useReportQuery = (reportId: string) =>
  useQuery({
    queryKey: reportKeys.reportById({ reportId }),
    queryFn: async () => {
      const { data: report } = await $api.reports.detailReport({
        path: { reportId },
      });

      if (!report) return null;

      return {
        ...report,
        comment: report.comment ? withScreenshotUrls(report.comment, report.screenshots) : null,
      };
    },
  });

export type ReportChanges = { comment?: string; status?: ReportStatusEnum };

const reportMutationKeys = {
  update: (props: { reportId: string }) => ['updateReport', props.reportId],
};

const carriesText = (save: MutationState<void, Error, ReportChanges>) =>
  save.variables?.comment !== undefined;

/** the last text sent: a mutation outlives the page, so the editor finds its state again on coming back */
export function useLastReportCommentSave(reportId: string) {
  return useMutationState({
    filters: { mutationKey: reportMutationKeys.update({ reportId }) },
    select: (mutation) => mutation.state as MutationState<void, Error, ReportChanges>,
  }).findLast(carriesText);
}

/** only the last text sent tells whether the screen is saved: the saves before it, settled, are of no use */
function forgetFormerSaves(mutationCache: MutationCache, reportId: string) {
  const saves = mutationCache.findAll({ mutationKey: reportMutationKeys.update({ reportId }) });
  const lastText = saves.findLast((save) =>
    carriesText(save.state as MutationState<void, Error, ReportChanges>),
  );
  for (const save of saves) {
    if (save !== lastText && save.state.status !== 'pending') mutationCache.remove(save);
  }
}

/** a 4xx often tells that the report changed meanwhile, as when its session was archived */
function isRefusal(error: Error): boolean {
  const { code } = failureOf(error);
  return code !== null && code >= 400 && code < 500;
}

export function useUpdateReportMutation(reportId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: (failureCount, error) => failureCount < 2 && isPassingFailure(error),
    mutationKey: reportMutationKeys.update({ reportId }),
    // the text and the status share the PATCH: a retried save must not land after a later one
    scope: { id: `report-${reportId}` },
    // offline, the member hears at once that the text is not saved rather than seeing it wait for a connection
    networkMode: 'always',
    // a text that failed still says so on coming back, however late: TanStack would drop it 5 minutes after the page
    gcTime: Infinity,

    mutationFn: async (body: ReportChanges): Promise<void> => {
      await $api.reports.updateReport({ path: { reportId }, body });
    },

    // the editor reads its text once, on opening: coming back to the report shows the cache, which must hold the last text sent
    onMutate: async ({ comment, status }) => {
      const queryKey = reportKeys.reportById({ reportId });
      await queryClient.cancelQueries({ queryKey });
      const previousState = queryClient.getQueryData<DetailedReportDto | null>(queryKey)?.state;
      queryClient.setQueryData<DetailedReportDto | null>(
        queryKey,
        (report) =>
          report && {
            ...report,
            ...(comment !== undefined && { comment }),
            ...(status && { state: status }),
          },
      );
      return { previousState };
    },

    // a status that failed shows the former one again, unless a later status replaced it meanwhile
    onError: (_error, { status }, context) => {
      const previousState = context?.previousState;
      if (!status || !previousState) return;
      queryClient.setQueryData<DetailedReportDto | null>(reportKeys.reportById({ reportId }), (report) =>
        report?.state === status ? { ...report, state: previousState } : report,
      );
    },

    onSettled: (_data, error) => {
      forgetFormerSaves(queryClient.getMutationCache(), reportId);
      // unlike the other mutations, a failure the API did not answer with a refusal keeps the cache:
      // reading the report again would put back the text the API still holds, and the member would lose theirs on coming back
      if (error && !isRefusal(error)) return;
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: reportKeys.reportById({ reportId }) }),
        queryClient.invalidateQueries({ queryKey: memberKeys.allListMemberGdsSessions() }),
        queryClient.invalidateQueries({ queryKey: memberKeys.allListMemberSessionReports() }),
      ]);
    },
  });
}

export function useDetachReportAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (path: { fileId: string; reportId: string }) => $api.reports.detachAttachment({ path }),
    onSettled: (_data, _error, { reportId }) =>
      queryClient.invalidateQueries({ queryKey: reportKeys.reportById({ reportId }) }),
  });
}

export function useAttachReportFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      files: File[];
      reportId: string;
      usage: AttachFilesData['query']['usage'];
    }) => {
      const { files, reportId, usage } = mutation;
      await $api.reports.attachFiles({
        path: { reportId },
        body: { files: files as File[] },
        query: { usage },
      });
    },
    onSettled: (_data, _error, { reportId }) =>
      queryClient.invalidateQueries({ queryKey: reportKeys.reportById({ reportId }) }),
  });
}

export function useAttachScreenshotMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { reportId: string; files: readonly File[] }) => {
      const { data } = await $api.reports.attachScreenshots({
        path: { reportId: mutation.reportId },
        body: { files: mutation.files as File[] },
      });

      return data ?? null;
    },
    onSettled: (_data, _error, { reportId }) =>
      queryClient.invalidateQueries({ queryKey: reportKeys.reportById({ reportId }) }),
  });
}
