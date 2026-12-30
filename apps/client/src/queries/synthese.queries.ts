import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { DetailedSyntheseDto, WriteSyntheseContentDto } from '@api/types';

import { autosaveMutationOptions } from './autosave-mutation';

export const syntheseKeys = {
  detailsSynthese: (props?: { nominationFileId: string; sessionId: string }) =>
    ['syntheses', 'detailsSynthese', props] as const,
  listSyntheseReaders: (props?: { nominationFileId: string; sessionId: string }) =>
    ['syntheses', 'listSyntheseReaders', props] as const,
};

export const useSyntheseQuery = (options: { nominationFileId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.syntheses.detailSynthese({ path: options });

      if (data) {
        data.synthese.content = withScreenshotUrls(data.synthese.content, data.synthese.screenshots);
      }

      return data ?? null;
    },
    queryKey: syntheseKeys.detailsSynthese(options),
    refetchOnWindowFocus: false,
  });

export function useAttachSyntheseFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { files: File[]; nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;
      await $api.syntheses.attachSyntheseFiles({
        body: { files: mutation.files },
        path: { nominationFileId, sessionId },
      });
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
      }),
  });
}

export function useRenameSyntheseAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      fileId: string;
      name: string;
      nominationFileId: string;
      sessionId: string;
    }) => {
      const { fileId, name, nominationFileId, sessionId } = mutation;
      await $api.syntheses.renameSyntheseAttachment({
        body: { name },
        path: { fileId, nominationFileId, sessionId },
      });
    },
    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
      }),
  });
}

export function useDetachSyntheseFilesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { fileIds: string[]; nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;

      await $api.syntheses.detachSyntheseFiles({
        path: { nominationFileId, sessionId },
        query: { fileIds: mutation.fileIds },
      });
    },
    onSuccess: (_, { fileIds, nominationFileId, sessionId }) => {
      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        (old: DetailedSyntheseDto | undefined) => {
          if (!old) return old;

          return {
            ...old,
            synthese: {
              ...old.synthese,
              attachments: old.synthese.attachments.filter((a) => !fileIds.includes(a.id)),
            },
          } satisfies DetailedSyntheseDto;
        },
      );
    },
  });
}

export const useGenerateSyntheseAttachmentPublicUrlMutation = () =>
  useMutation({
    async mutationFn(mutation: {
      fileId: string;
      nominationFileId: string;
      sessionId: string;
    }): Promise<string> {
      const { fileId, nominationFileId, sessionId } = mutation;
      const { data } = await $api.syntheses.generateAttachmentPublicUrl({
        path: { fileId, nominationFileId, sessionId },
        throwOnError: true,
      });

      return data.url;
    },
  });

export function useIncludeFileInSyntheseContentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { files: readonly File[]; nominationFileId: string; sessionId: string }) => {
      const { files, nominationFileId, sessionId } = mutation;
      const { data } = await $api.syntheses.includeFilesInContent({
        body: { files: [...files] },
        path: { nominationFileId, sessionId },
      });

      return data ?? null;
    },

    onSuccess(data, { nominationFileId, sessionId }) {
      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        (old: DetailedSyntheseDto | undefined) => {
          if (!old || !data) return old;

          return {
            ...old,
            synthese: {
              ...old.synthese,
              screenshots: old.synthese.screenshots.concat(data.items),
            },
          } satisfies DetailedSyntheseDto;
        },
      );
    },
  });
}

export const syntheseMutationKeys = {
  write: (props: { nominationFileId: string }) => ['writeSynthese', props.nominationFileId],
};

export function useWriteSyntheseMutation(path: { nominationFileId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  const queryKey = syntheseKeys.detailsSynthese(path);
  return useMutation({
    ...autosaveMutationOptions({
      invalidate: () => queryClient.invalidateQueries({ queryKey }),
      mutationKey: syntheseMutationKeys.write(path),
      queryClient,
      queryKey,
      write: (synthese: DetailedSyntheseDto, { text }: { text: string }): DetailedSyntheseDto => ({
        ...synthese,
        synthese: { ...synthese.synthese, content: text },
      }),
    }),

    mutationFn: async ({ text }: { text: string }): Promise<void> => {
      const body: WriteSyntheseContentDto = { content: text };
      await $api.syntheses.writeSynthese({ body, path });
    },
  });
}

export const useSyntheseReadersQuery = (options: { nominationFileId: string; sessionId: string }) =>
  useQuery({
    queryFn: async () => {
      const { data } = await $api.syntheses.listSyntheseReaders({ path: options, throwOnError: true });
      return data;
    },
    queryKey: syntheseKeys.listSyntheseReaders(options),
    staleTime: 30_000,
  });

export function useUpdateSyntheseReadersMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: {
      nominationFileId: string;
      readerIds: readonly string[];
      sessionId: string;
    }) => {
      const { nominationFileId, readerIds, sessionId } = mutation;
      await $api.syntheses.updateSyntheseReadersList({
        body: { readerIds: readerIds as string[] },
        path: { nominationFileId, sessionId },
      });
    },

    onSettled: (_data, _error, { nominationFileId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: syntheseKeys.detailsSynthese({ nominationFileId, sessionId }),
        }),
        queryClient.invalidateQueries({
          queryKey: syntheseKeys.listSyntheseReaders({ nominationFileId, sessionId }),
        }),
      ]),
  });
}

export function useCreateSyntheseMutation() {
  return useMutation({
    mutationFn: async (mutation: { nominationFileId: string; sessionId: string }) => {
      const { nominationFileId, sessionId } = mutation;
      const { data } = await $api.syntheses.createSynthese({
        path: { nominationFileId, sessionId },
      });

      return data ?? null;
    },
  });
}
