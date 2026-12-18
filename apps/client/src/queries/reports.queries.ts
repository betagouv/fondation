import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { TextSave } from '@/shared/hooks/useAutosave';
import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { AttachFilesData, DetailedReportDto, UpdateReportDto } from '@api/types';

import { autosaveMutationOptions } from './autosave-mutation';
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

/** the report's text, or its status, which shares its request */
export type ReportSave = TextSave & Pick<UpdateReportDto, 'status'>;

export const reportMutationKeys = {
  update: (props: { reportId: string }) => ['updateReport', props.reportId],
};

// the status shares the PATCH, and so the order, of the text saved as it is written
export function useUpdateReportMutation(reportId: string) {
  const queryClient = useQueryClient();
  const queryKey = reportKeys.reportById({ reportId });
  return useMutation({
    ...autosaveMutationOptions({
      invalidate: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey }),
          queryClient.invalidateQueries({ queryKey: memberKeys.allListMemberGdsSessions() }),
          queryClient.invalidateQueries({ queryKey: memberKeys.allListMemberSessionReports() }),
        ]),
      mutationKey: reportMutationKeys.update({ reportId }),
      queryClient,
      queryKey,
      write: (report: DetailedReportDto, { status, text }: ReportSave) => ({
        ...report,
        ...(text !== undefined && { comment: text }),
        ...(status && { state: status }),
      }),
    }),

    mutationFn: async ({ status, text }: ReportSave): Promise<void> => {
      const body: UpdateReportDto = { comment: text, status };
      await $api.reports.updateReport({ path: { reportId }, body });
    },

    // a status that failed shows the former one again, unless a later status replaced it meanwhile.
    // The former one may have failed too, so the report is read again: the text not saved stays, see useAutosave
    onError: (_error, { status }, context) => {
      if (!status) return;
      const previousState = context?.previous?.state;
      if (previousState) {
        queryClient.setQueryData<DetailedReportDto | null>(queryKey, (report) =>
          report?.state === status ? { ...report, state: previousState } : report,
        );
      }
      void queryClient.invalidateQueries({ queryKey });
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
