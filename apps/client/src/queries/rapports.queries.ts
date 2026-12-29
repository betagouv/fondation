import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { TextSave } from '@/shared/hooks/useAutosave';
import { withScreenshotUrls } from '@/utils/with-screenshot-urls';
import * as $api from '@api/sdk';
import type { AttachFilesData, DetailedRapportDto, UpdateRapportDto } from '@api/types';

import { autosaveMutationOptions } from './autosave-mutation';
import { membreKeys } from './membres.queries';

export const rapportKeys = {
  rapportById: (props: { rapportId: string }) => ['rapport', props.rapportId],
  myRapport: (props: { nominationFileId: string }) => ['rapport', 'mine', props.nominationFileId],
};

export const useMyRapportQuery = (props: {
  enabled: boolean;
  nominationFileId: string;
  sessionId: string;
  userId: string | undefined;
}) =>
  useQuery({
    enabled: props.enabled && !!props.userId,
    queryFn: async () => {
      const { data } = await $api.membres.searchNominationFileMembresRapport({
        path: {
          nominationFileId: props.nominationFileId,
          sessionId: props.sessionId,
          userId: props.userId ?? '',
        },
      });
      return data?.rapport ?? null;
    },
    queryKey: rapportKeys.myRapport({ nominationFileId: props.nominationFileId }),
  });

export const useGenerateRapportAttachmentUrlMutation = () =>
  useMutation({
    mutationFn: async (path: { fileId: string; rapportId: string }): Promise<string> => {
      const { data } = await $api.rapports.getAttachmentUrl({ path });
      if (!data) throw new Error(`no public url for ${path.fileId}`);

      return data.url;
    },
  });

export const useRapportQuery = (rapportId: string) =>
  useQuery({
    queryKey: rapportKeys.rapportById({ rapportId }),
    queryFn: async () => {
      const { data: rapport } = await $api.rapports.detailRapport({
        path: { rapportId },
      });

      if (!rapport) return null;

      return {
        ...rapport,
        comment: rapport.comment ? withScreenshotUrls(rapport.comment, rapport.screenshots) : null,
      };
    },
  });

/** the rapport's text, or its status, which shares its request */
export type RapportSave = TextSave & Pick<UpdateRapportDto, 'status'>;

export const rapportMutationKeys = {
  update: (props: { rapportId: string }) => ['updateRapport', props.rapportId],
};

// the status shares the PATCH, and so the order, of the text saved as it is written
export function useUpdateRapportMutation(rapportId: string) {
  const queryClient = useQueryClient();
  const queryKey = rapportKeys.rapportById({ rapportId });
  return useMutation({
    ...autosaveMutationOptions({
      invalidate: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey }),
          queryClient.invalidateQueries({ queryKey: membreKeys.allListMembreGdsSessions() }),
          queryClient.invalidateQueries({ queryKey: membreKeys.allListMembreSessionRapports() }),
        ]),
      mutationKey: rapportMutationKeys.update({ rapportId }),
      queryClient,
      queryKey,
      write: (rapport: DetailedRapportDto, { status, text }: RapportSave) => ({
        ...rapport,
        ...(text !== undefined && { comment: text }),
        ...(status && { state: status }),
      }),
    }),

    mutationFn: async ({ status, text }: RapportSave): Promise<void> => {
      const body: UpdateRapportDto = { comment: text, status };
      await $api.rapports.updateRapport({ path: { rapportId }, body });
    },

    // a status that failed shows the former one again, unless a later status replaced it meanwhile.
    // The former one may have failed too, so the rapport is read again: the text not saved stays, see useAutosave
    onError: (_error, { status }, context) => {
      if (!status) return;
      const previousState = context?.previous?.state;
      if (previousState) {
        queryClient.setQueryData<DetailedRapportDto | null>(queryKey, (rapport) =>
          rapport?.state === status ? { ...rapport, state: previousState } : rapport,
        );
      }
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useDetachRapportAttachmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (path: { fileId: string; rapportId: string }) => $api.rapports.detachAttachment({ path }),
    onSettled: (_data, _error, { rapportId }) =>
      queryClient.invalidateQueries({ queryKey: rapportKeys.rapportById({ rapportId }) }),
  });
}

export function useAttachRapportFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      files: File[];
      rapportId: string;
      usage: AttachFilesData['query']['usage'];
    }) => {
      const { files, rapportId, usage } = mutation;
      await $api.rapports.attachFiles({
        path: { rapportId },
        body: { files: files as File[] },
        query: { usage },
      });
    },
    onSettled: (_data, _error, { rapportId }) =>
      queryClient.invalidateQueries({ queryKey: rapportKeys.rapportById({ rapportId }) }),
  });
}

export function useAttachScreenshotMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: { rapportId: string; files: readonly File[] }) => {
      const { data } = await $api.rapports.attachScreenshots({
        path: { rapportId: mutation.rapportId },
        body: { files: mutation.files as File[] },
      });

      return data ?? null;
    },
    onSettled: (_data, _error, { rapportId }) =>
      queryClient.invalidateQueries({ queryKey: rapportKeys.rapportById({ rapportId }) }),
  });
}
