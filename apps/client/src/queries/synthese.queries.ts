import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { DetailedSyntheseDto, WriteSyntheseContentDto } from '@api/types';

import { autosaveMutationOptions } from './autosave-mutation';

export const syntheseKeys = {
  detailsSynthese: (props?: { propositionId: string; sessionId: string }) =>
    ['syntheses', 'detailsSynthese', props] as const,
  listSyntheseReaders: (props?: { propositionId: string; sessionId: string }) =>
    ['syntheses', 'listSyntheseReaders', props] as const,
};

export const useSyntheseQuery = (options: { propositionId: string; sessionId: string }) =>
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
    mutationFn: async (mutation: { files: File[]; propositionId: string; sessionId: string }) => {
      const { propositionId, sessionId } = mutation;
      await $api.syntheses.attachSyntheseFiles({
        body: { files: mutation.files },
        path: { propositionId, sessionId },
      });
    },
    onSettled: (_data, _error, { propositionId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: syntheseKeys.detailsSynthese({ propositionId, sessionId }),
      }),
  });
}

export function useRenameSyntheseAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      fileId: string;
      name: string;
      propositionId: string;
      sessionId: string;
    }) => {
      const { fileId, name, propositionId, sessionId } = mutation;
      await $api.syntheses.renameSyntheseAttachment({
        body: { name },
        path: { fileId, propositionId, sessionId },
      });
    },
    onSettled: (_data, _error, { propositionId, sessionId }) =>
      queryClient.invalidateQueries({
        queryKey: syntheseKeys.detailsSynthese({ propositionId, sessionId }),
      }),
  });
}

export function useDetachSyntheseFilesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mutation: { fileIds: string[]; propositionId: string; sessionId: string }) => {
      const { propositionId, sessionId } = mutation;

      await $api.syntheses.detachSyntheseFiles({
        path: { propositionId, sessionId },
        query: { fileIds: mutation.fileIds },
      });
    },
    onSuccess: (_, { fileIds, propositionId, sessionId }) => {
      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ propositionId, sessionId }),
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
      propositionId: string;
      sessionId: string;
    }): Promise<string> {
      const { fileId, propositionId, sessionId } = mutation;
      const { data } = await $api.syntheses.generateAttachmentPublicUrl({
        path: { fileId, propositionId, sessionId },
        throwOnError: true,
      });

      return data.url;
    },
  });

export function useIncludeFileInSyntheseContentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { files: readonly File[]; propositionId: string; sessionId: string }) => {
      const { files, propositionId, sessionId } = mutation;
      const { data } = await $api.syntheses.includeFilesInContent({
        body: { files: [...files] },
        path: { propositionId, sessionId },
      });

      return data ?? null;
    },

    onSuccess(data, { propositionId, sessionId }) {
      queryClient.setQueryData(
        syntheseKeys.detailsSynthese({ propositionId, sessionId }),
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
  write: (props: { propositionId: string }) => ['writeSynthese', props.propositionId],
};

export function useWriteSyntheseMutation(path: { propositionId: string; sessionId: string }) {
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

export const useSyntheseReadersQuery = (options: { propositionId: string; sessionId: string }) =>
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
      propositionId: string;
      readerIds: readonly string[];
      sessionId: string;
    }) => {
      const { propositionId, readerIds, sessionId } = mutation;
      await $api.syntheses.updateSyntheseReadersList({
        body: { readerIds: readerIds as string[] },
        path: { propositionId, sessionId },
      });
    },

    onSettled: (_data, _error, { propositionId, sessionId }) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: syntheseKeys.detailsSynthese({ propositionId, sessionId }),
        }),
        queryClient.invalidateQueries({
          queryKey: syntheseKeys.listSyntheseReaders({ propositionId, sessionId }),
        }),
      ]),
  });
}

export function useCreateSyntheseMutation() {
  return useMutation({
    mutationFn: async (mutation: { propositionId: string; sessionId: string }) => {
      const { propositionId, sessionId } = mutation;
      const { data } = await $api.syntheses.createSynthese({
        path: { propositionId, sessionId },
      });

      return data ?? null;
    },
  });
}
