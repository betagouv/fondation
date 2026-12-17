import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { autosaveMutationOptions } from '@/shared/hooks/useAutosave';
import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { DetailedSummaryDto } from '@api/types';

export const summaryKeys = {
  detailsSummary: (props?: { nominationFileId: string; sessionId: string }) =>
    ['summaries', 'detailsSummary', props] as const,
  listSummaryReaders: (props?: { nominationFileId: string; sessionId: string }) =>
    ['summaries', 'listSummaryReaders', props] as const,
};

export const useSummaryQuery = (options: { nominationFileId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.summaries.detailSummary({ path: options });

      if (data) {
        data.summary.content = withScreenshotUrls(data.summary.content, data.summary.screenshots);
      }

      return data ?? null;
    },
    queryKey: summaryKeys.detailsSummary(options),
    refetchOnWindowFocus: false,
  });

export function useAttachSummaryFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { files: File[]; nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;
      await $api.summaries.attachSummaryFiles({
        body: { files: mutation.files },
        path: { nominationFileId, sessionId },
      });
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: summaryKeys.detailsSummary({ nominationFileId, sessionId }),
      }),
  });
}

export function useRenameSummaryAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      fileId: string;
      name: string;
      nominationFileId: string;
      sessionId: string;
    }) => {
      const { fileId, name, nominationFileId, sessionId } = mutation;
      await $api.summaries.renameSummaryAttachment({
        body: { name },
        path: { fileId, nominationFileId, sessionId },
      });
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: summaryKeys.detailsSummary({ nominationFileId, sessionId }),
      }),
  });
}

export function useDetachSummaryFilesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { fileIds: string[]; nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;

      await $api.summaries.detachSummaryFiles({
        path: { nominationFileId, sessionId },
        query: { fileIds: mutation.fileIds },
      });
    },
    onSuccess: (_, { fileIds, nominationFileId, sessionId }) => {
      queryClient.setQueryData(
        summaryKeys.detailsSummary({ nominationFileId, sessionId }),
        (old: DetailedSummaryDto | undefined) => {
          if (!old) return old;

          return {
            ...old,
            summary: {
              ...old.summary,
              attachments: old.summary.attachments.filter((a) => !fileIds.includes(a.id)),
            },
          } satisfies DetailedSummaryDto;
        },
      );
    },
  });
}

export const useGenerateSummaryAttachmentPublicUrlMutation = () =>
  useMutation({
    async mutationFn(mutation: {
      fileId: string;
      nominationFileId: string;
      sessionId: string;
    }): Promise<string> {
      const { fileId, nominationFileId, sessionId } = mutation;
      const { data } = await $api.summaries.generateAttachmentPublicUrl({
        path: { fileId, nominationFileId, sessionId },
        throwOnError: true,
      });

      return data.url;
    },
  });

export function useIncludeFileInSummaryContentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { files: readonly File[]; nominationFileId: string; sessionId: string }) => {
      const { files, nominationFileId, sessionId } = mutation;
      const { data } = await $api.summaries.includeFilesInContent({
        body: { files: [...files] },
        path: { nominationFileId, sessionId },
      });

      return data ?? null;
    },

    onSuccess(data, { nominationFileId, sessionId }) {
      queryClient.setQueryData(
        summaryKeys.detailsSummary({ nominationFileId, sessionId }),
        (old: DetailedSummaryDto | undefined) => {
          if (!old || !data) return old;

          return {
            ...old,
            summary: {
              ...old.summary,
              screenshots: old.summary.screenshots.concat(data.items),
            },
          } satisfies DetailedSummaryDto;
        },
      );
    },
  });
}

export const summaryMutationKeys = {
  write: (props: { nominationFileId: string }) => ['writeSummary', props.nominationFileId],
};

/** the text travels in `comment`, where useAutosave reads the text a save carries, and leaves as `content` */
export function useWriteSummaryMutation(path: { nominationFileId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  const queryKey = summaryKeys.detailsSummary(path);
  return useMutation({
    ...autosaveMutationOptions({
      invalidate: () => queryClient.invalidateQueries({ queryKey }),
      mutationKey: summaryMutationKeys.write(path),
      queryClient,
      queryKey,
      write: (summary: DetailedSummaryDto, { comment }: { comment: string }): DetailedSummaryDto => ({
        ...summary,
        summary: { ...summary.summary, content: comment },
      }),
    }),

    mutationFn: async ({ comment }: { comment: string }): Promise<void> => {
      await $api.summaries.writeSummary({ body: { content: comment }, path });
    },
  });
}

export const useSummaryReadersQuery = (options: { nominationFileId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.summaries.listSummaryReaders({ path: options, throwOnError: true });
      return data;
    },
    queryKey: summaryKeys.listSummaryReaders(options),
    staleTime: 30_000,
  });

export function useUpdateSummaryReadersMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      nominationFileId: string;
      readerIds: readonly string[];
      sessionId: string;
    }) => {
      const { nominationFileId, readerIds, sessionId } = mutation;
      await $api.summaries.updateSummaryReadersList({
        body: { readerIds: readerIds as string[] },
        path: { nominationFileId, sessionId },
      });
    },

    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: summaryKeys.detailsSummary({ nominationFileId, sessionId }),
        }),
        queryClient.invalidateQueries({
          queryKey: summaryKeys.listSummaryReaders({ nominationFileId, sessionId }),
        }),
      ]),
  });
}

export function useCreateSummaryMutation() {
  return useMutation({
    mutationFn: async (mutation: { nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;
      const { data } = await $api.summaries.createSummary({
        path: { nominationFileId, sessionId },
      });

      return data ?? null;
    },
  });
}
