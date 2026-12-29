import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import { useTab } from '@/shared/hooks/useTab';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { withValidationError } from '@/utils/validation-error';
import * as $api from '@api/sdk';
import type { FoundDocsMembresDto, FoundJusticeContactsDto } from '@api/types';

import { sessionKeys } from './nomination-sessions.queries';

export const ordreDuJourKeys = {
  allSessionDocs: () => ['ordreDuJour', 'findSessionDocs'] as const,
  detailsOrdreDuJourFiles: (query: { ordreDuJourId: string | undefined | null }) =>
    ['ordreDuJour', 'detailsOrdreDuJourFiles', query.ordreDuJourId ?? undefined] as const,
  detailsOrdreDuJourMetadata: (query: { ordreDuJourId: string | undefined | null }) =>
    ['ordreDuJour', 'detailsOrdreDuJourMetadata', query.ordreDuJourId ?? undefined] as const,
  documentBlocks: (id: string | undefined | null) =>
    ['ordreDuJour', 'documentBlocks', id ?? undefined] as const,
  findOrdreDuJourNominationFiles: (query: { sessionId: string }) =>
    ['ordreDuJour', 'findOrdreDuJourNominationFiles', query.sessionId] as const,
  findSessionDocs: (sessionId: string) => ['ordreDuJour', 'findSessionDocs', sessionId] as const,
  isSessionReadyForDocGeneration: (sessionId: string) =>
    ['ordreDuJour', 'isSessionReadyForDocGeneration', sessionId] as const,
  ordreDuJourHtml: (id: string) => ['ordreDuJour', 'ordreDuJourHtml', id] as const,
};

export function useCreateOrdreDuJourMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      date: PlainDateOnly;
      nominationFileIds: string[];
      presidentDeSeanceId: string;
      sessionId: string;
      sessionMeetingDate: PlainDateOnly;
    }) =>
      $api.docs
        .createOrdreDuJour({
          body: {
            date: command.date,
            nominationFileIds: command.nominationFileIds,
            presidentDeSeanceId: command.presidentDeSeanceId,
            sessionMeetingDate: command.sessionMeetingDate,
          },
          path: { sessionId: command.sessionId },
        })
        .then(({ data }) => data!),

    onSettled: (_data, _error, { sessionId }) => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.findOrdreDuJourNominationFiles({ sessionId }),
      });
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export const useDetailsOrdreDuJourMetadataQuery = (query: { ordreDuJourId: string | undefined | null }) =>
  useQuery({
    enabled: !!query.ordreDuJourId,
    queryFn: async () => {
      if (!query.ordreDuJourId) return;

      const { data = null } = await $api.docs.detailsOrdreDuJourMetadata({
        path: { ordreDuJourId: query.ordreDuJourId },
      });
      return data;
    },
    queryKey: ordreDuJourKeys.detailsOrdreDuJourMetadata(query),
  });

export const useDetailsOrdreDuJourFilesQuery = (query: { ordreDuJourId: string | undefined | null }) =>
  useQuery({
    enabled: !!query.ordreDuJourId,
    queryFn: async () => {
      if (!query.ordreDuJourId) return null;

      const { data = null } = await $api.docs.detailsOrdreDuJourFiles({
        path: { ordreDuJourId: query.ordreDuJourId },
      });
      return data;
    },
    queryKey: ordreDuJourKeys.detailsOrdreDuJourFiles(query),
  });

export function useUpdateOrdreDuJourMetadataMutation(sessionId: string, ordreDuJourId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      date: PlainDateOnly;
      presidentDeSeanceId: string;
      sessionMeetingDate: PlainDateOnly;
    }) =>
      $api.docs.updateOrdreDuJourMetadata({
        body: {
          date: command.date,
          presidentDeSeanceId: command.presidentDeSeanceId,
          sessionMeetingDate: command.sessionMeetingDate,
        },
        path: { ordreDuJourId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.detailsOrdreDuJourMetadata({ ordreDuJourId }),
      });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.ordreDuJourHtml(ordreDuJourId) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.documentBlocks(ordreDuJourId) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
    },
  });
}

export function useUpdateOrdreDuJourFilesMutation(sessionId: string, ordreDuJourId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { nominationFileIds: string[] }) =>
      $api.docs.updateOrdreDuJourFiles({
        body: { nominationFileIds: command.nominationFileIds },
        path: { ordreDuJourId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.findOrdreDuJourNominationFiles({ sessionId }),
      });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.detailsOrdreDuJourFiles({ ordreDuJourId }) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.ordreDuJourHtml(ordreDuJourId) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.documentBlocks(ordreDuJourId) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
    },
  });
}

export const useOrdreDuJourHtmlQuery = (query: { id: string | undefined }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .generateOrdreDuJourHtml({
          parseAs: 'text',
          path: { ordreDuJourId: query.id! },
        })
        .then(({ data }) => (data ?? null) as string | null),
    queryKey: ordreDuJourKeys.ordreDuJourHtml(query.id ?? ''),
  });

const htmlMutationKeys = {
  noticeDeRestitutionHtml: ['docs', 'updateNoticeDeRestitutionHtml'] as const,
};

export function useValidateOrdreDuJourMutation(mutation: { ordreDuJourId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.validateOrdreDuJour({ path: { ordreDuJourId: mutation.ordreDuJourId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.ordreDuJourHtml(mutation.ordreDuJourId),
      });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.documentBlocks(mutation.ordreDuJourId),
      });
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
      await queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.all() });
    },
  });
}

export function useDiscardOrdreDuJourDraftMutation(mutation: { ordreDuJourId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.discardOrdreDuJourDraft({ path: { ordreDuJourId: mutation.ordreDuJourId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.ordreDuJourHtml(mutation.ordreDuJourId),
      });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.documentBlocks(mutation.ordreDuJourId),
      });
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.detailsOrdreDuJourMetadata({ ordreDuJourId: mutation.ordreDuJourId }),
      });
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.detailsOrdreDuJourFiles({ ordreDuJourId: mutation.ordreDuJourId }),
      });
    },
  });
}

export const useOrdreDuJourDocumentBlocksQuery = (query: { id: string | undefined | null }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId: query.id! } })
        .then(({ data = null }) => data),
    queryKey: ordreDuJourKeys.documentBlocks(query.id),
  });

export const useFindOrdreDuJourNominationFilesQuery = (query: { enabled?: boolean; sessionId: string }) =>
  useQuery({
    enabled: query.enabled ?? true,
    queryFn: () =>
      $api.docs
        .findOrdreDuJourNominationFiles({ path: { sessionId: query.sessionId } })
        .then(({ data = null }) => data),
    queryKey: ordreDuJourKeys.findOrdreDuJourNominationFiles({ sessionId: query.sessionId }),
  });

export const useFindSessionDocsQuery = (query: { sessionId: string }) =>
  useQuery({
    queryFn: () =>
      $api.docs
        .findSessionDocs({ path: { sessionId: query.sessionId }, priority: 'low' })
        .then(({ data = null }) => data),
    queryKey: ordreDuJourKeys.findSessionDocs(query.sessionId),
  });

export const useDetailsSessionOrdreDuJourMutation = () =>
  useMutation({
    mutationFn: async (command: { ordreDuJourId: string; sessionId: string }) => {
      const { data, response } = await $api.docs.detailsSessionOrdreDuJour({
        path: { ordreDuJourId: command.ordreDuJourId, sessionId: command.sessionId },
      });

      if (!data) throw new Error(`ordre du jour document unavailable (${response?.status})`);
      return data;
    },
  });

export const useDetailsSessionProcesVerbauxMutation = () =>
  useMutation({
    mutationFn: async (command: { procesVerbalId: string; sessionId: string }) => {
      const { data, response } = await $api.docs.detailsSessionProcesVerbal({
        path: { procesVerbalId: command.procesVerbalId, sessionId: command.sessionId },
      });

      if (!data) throw new Error(`procès-verbal document unavailable (${response?.status})`);
      return data;
    },
  });

export const useIsSessionReadyForDocGenerationQuery = (query: { sessionId: string }) =>
  useQuery({
    queryFn: () =>
      $api.docs
        .isSessionReadyForDocGeneration({ path: { sessionId: query.sessionId } })
        .then(({ data = null }) => data),
    queryKey: ordreDuJourKeys.isSessionReadyForDocGeneration(query.sessionId),
  });

export function useDeleteOrdreDuJour(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { ordreDuJourId: string }) =>
      $api.docs.deleteOrdreDuJour({ path: { ordreDuJourId: mutation.ordreDuJourId } }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.isSessionReadyForDocGeneration(sessionId),
      });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all() });
    },
  });
}

export const procesVerbalKeys = {
  all: <const T extends unknown[]>(...parts: T) => ['procesVerbal', ...parts] as const,

  details: (id: string | null | undefined) => procesVerbalKeys.all(id),

  document: (id: string) => procesVerbalKeys.all(id, 'document'),

  html: (id: string) => procesVerbalKeys.all(id, 'html'),

  listOrdresDuJour: (query: { ignoreProcesVerbalId?: string; sessionId: string }) =>
    procesVerbalKeys.all('listOrdresDuJour', query.sessionId, query.ignoreProcesVerbalId),

  listSecretairesDeSeance: () => procesVerbalKeys.all('listSecretairesDeSeance'),
};

export const useListOrdresDuJourForNewProcesVerbalQuery = (query: {
  ignoreProcesVerbalId?: string;
  sessionId: string;
}) =>
  useQuery({
    queryFn: () =>
      $api.docs
        .listOrdresDuJourForNewProcesVerbal({
          path: { sessionId: query.sessionId },
          query: { ignoreProcesVerbalId: query.ignoreProcesVerbalId },
        })
        .then(({ data = null }) => data),
    queryKey: procesVerbalKeys.listOrdresDuJour(query),
  });

export const useListSecretairesDeSeanceQuery = () =>
  useQuery({
    queryFn: () => $api.docs.listSecretairesDeSeance().then(({ data = null }) => data),
    queryKey: procesVerbalKeys.listSecretairesDeSeance(),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

export function useCreateProcesVerbalMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      hasRenunciation: boolean;
      justiceDepartmentContactId: string;
      membres: string[];
      ordreDuJourId: string;
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      sessionId: string;
      sessionMeetingDate: { year: number; month: number; day: number };
      sessionMeetingEndingTime: { hours: number; minutes: number };
      sessionMeetingTime: { hours: number; minutes?: number };
    }) =>
      $api.docs
        .createProcesVerbal({
          body: {
            absentMembreIds: command.membres as [string, ...string[]],
            hasRenunciation: command.hasRenunciation,
            justiceDepartmentContactId: command.justiceDepartmentContactId,
            ordreDuJourId: command.ordreDuJourId,
            presidentDeSeanceId: command.presidentDeSeanceId,
            secretaireDeSeanceId: command.secretaireDeSeanceId,
            sessionMeetingDate: command.sessionMeetingDate,
            sessionMeetingEndingTime: command.sessionMeetingEndingTime,
            sessionMeetingTime: command.sessionMeetingTime,
          },
          path: { sessionId: command.sessionId },
        })
        .then(({ data }) => data!),
    onSettled(_data, _error, { sessionId }) {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.detailSession({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export const useProcesVerbalHtmlQuery = (query: { id: string | undefined }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .generateProcesVerbalHtml({
          parseAs: 'text',
          path: { procesVerbalId: query.id! },
        })
        .then(({ data }) => (data ?? null) as string | null),
    queryKey: procesVerbalKeys.html(query.id ?? ''),
  });

export const useProcesVerbalDocumentQuery = (query: { id: string | undefined | null }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .detailsProcesVerbalDocument({ path: { procesVerbalId: query.id! } })
        .then(({ data = null }) => data),
    queryKey: procesVerbalKeys.document(query.id ?? ''),
  });

export function useEditProcesVerbalFileNoteMutation(mutation: { procesVerbalId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { html: string; nominationFileId: string }) =>
      $api.docs
        .editProcesVerbalFileNote({
          body: { html: command.html },
          path: { nominationFileId: command.nominationFileId, procesVerbalId: mutation.procesVerbalId },
        })
        .then(({ data }) => data!),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(mutation.procesVerbalId) });
    },
  });
}

export function useDeleteProcesVerbalFileNoteMutation(mutation: {
  procesVerbalId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { nominationFileId: string }) =>
      $api.docs.deleteProcesVerbalFileNote({
        path: { nominationFileId: command.nominationFileId, procesVerbalId: mutation.procesVerbalId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(mutation.procesVerbalId) });
    },
  });
}

export function useResetProcesVerbalFileNoteMutation(mutation: {
  procesVerbalId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { nominationFileId: string }) =>
      $api.docs.resetProcesVerbalFileNote({
        path: { nominationFileId: command.nominationFileId, procesVerbalId: mutation.procesVerbalId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(mutation.procesVerbalId) });
    },
  });
}

export function useValidateProcesVerbalMutation(mutation: { procesVerbalId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.validateProcesVerbal({ path: { procesVerbalId: mutation.procesVerbalId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId),
      });
      await queryClient.invalidateQueries({
        queryKey: sessionKeys.listSessionNominationFiles({ sessionId: mutation.sessionId }),
      });
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(mutation.procesVerbalId) });
    },
  });
}

export function useDiscardProcesVerbalDraftMutation(mutation: { procesVerbalId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.discardProcesVerbalDraft({ path: { procesVerbalId: mutation.procesVerbalId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(mutation.procesVerbalId) });
    },
  });
}

export function useDeleteProcesVerbalMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { procesVerbalId: string }) =>
      $api.docs.deleteProcesVerbal({ path: { procesVerbalId: mutation.procesVerbalId } }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.isSessionReadyForDocGeneration(sessionId),
      });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export const useDetailsProcesVerbalQuery = (query: { procesVerbalId: string | undefined | null }) =>
  useQuery({
    enabled: !!query.procesVerbalId,
    queryFn: async () => {
      if (!query.procesVerbalId) return;

      const { data = null } = await $api.docs.detailsProcesVerbal({
        path: { procesVerbalId: query.procesVerbalId },
      });
      return data;
    },
    queryKey: procesVerbalKeys.details(query.procesVerbalId),
  });

export function useUpdateProcesVerbalMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      hasRenunciation: boolean;
      justiceDepartmentContactId: string;
      membres: string[];
      presidentDeSeanceId: string;
      procesVerbalId: string;
      secretaireDeSeanceId: string;
      sessionMeetingDate: { year: number; month: number; day: number };
      sessionMeetingEndingTime: { hours: number; minutes?: number };
      sessionMeetingTime: { hours: number; minutes?: number };
    }) =>
      $api.docs
        .updateProcesVerbal({
          body: {
            absentMembreIds: command.membres as [string, ...string[]],
            hasRenunciation: command.hasRenunciation,
            justiceDepartmentContactId: command.justiceDepartmentContactId,
            presidentDeSeanceId: command.presidentDeSeanceId,
            secretaireDeSeanceId: command.secretaireDeSeanceId,
            sessionMeetingDate: command.sessionMeetingDate,
            sessionMeetingEndingTime: command.sessionMeetingEndingTime,
            sessionMeetingTime: command.sessionMeetingTime,
          },
          path: { procesVerbalId: command.procesVerbalId },
        })
        .then(({ data }) => data!),

    onSettled: (_data, _error, { procesVerbalId }) => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.detailSession({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.details(procesVerbalId) });
    },
  });
}

export const noticeDeRestitutionKeys = {
  all: () => ['noticeDeRestitution'] as const,
  html: (query: { id: string | undefined | null }) =>
    ['noticeDeRestitution', 'html', query.id ?? undefined] as const,
  metadata: (query: { id: string | undefined | null }) =>
    ['noticeDeRestitution', 'metadata', query.id ?? undefined] as const,
  ordresDuJour: (query: { ignore: string | null | undefined }) =>
    ['noticeDeRestitution', 'ordresDuJour', query.ignore || undefined] as const,
  restituees: (query: { pageIndex?: number; pageSize?: number } = {}) =>
    ['noticeDeRestitution', 'restituees', query.pageIndex, query.pageSize] as const,
  toRestituer: () => ['noticeDeRestitution', 'toRestituer'] as const,
};

export const useListNoticesDeRestitutionOrdresDuJourQuery = (
  options: { ignoreNoticeDeRestitutionId?: string | undefined | null } = {},
) =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listNoticeDeRestitutionOrdresDuJour({
        query: { ignore: options.ignoreNoticeDeRestitutionId ?? undefined },
      });
      return data;
    },
    queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: options.ignoreNoticeDeRestitutionId }),
  });

export function useCreateNoticeDeRestitutionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      absentMembres: string[];
      date: { year: number; month: number; day: number };
      hasRenunciation: boolean;
      justiceContactId: string;
      ordresDuJour: { comment: string | null; id: string }[];
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      time: { hours: number; minutes: number };
    }) =>
      $api.docs.createNoticeDeRestitution({
        body: body,
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() }),
        queryClient.invalidateQueries({
          queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export function useUpdateNoticeDeRestitutionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      absentMembres: string[];
      date: { year: number; month: number; day: number };
      hasRenunciation: boolean;
      id: string;
      justiceContactId: string;
      ordresDuJour: { comment: string | null; id: string }[];
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      time: { hours: number; minutes: number };
    }) =>
      $api.docs.updateNoticeDeRestitution({
        body,
        path: { noticeDeRestitutionId: body.id },
      }),
    onSettled: (_data, _error, { id }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() }),
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.metadata({ id }) }),
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.html({ id }) }),
        queryClient.invalidateQueries({
          queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export const useNoticeDeRestitutionMetadataQuery = (options: {
  noticeDeRestitutionId: string | undefined | null;
}) =>
  useQuery({
    enabled: !!options.noticeDeRestitutionId,
    queryFn: async () => {
      if (!options.noticeDeRestitutionId) return null;
      const { data = null } = await $api.docs.detailsNoticeDeRestitutionMetadata({
        path: { noticeDeRestitutionId: options.noticeDeRestitutionId },
      });

      return data;
    },
    queryKey: noticeDeRestitutionKeys.metadata({ id: options.noticeDeRestitutionId }),
  });

export const useNoticeDeRestitutionHtmlQuery = (options: {
  noticeDeRestitutionId: string | undefined | null;
}) =>
  useQuery({
    enabled: !!options.noticeDeRestitutionId,
    queryFn: async () => {
      if (!options.noticeDeRestitutionId) return null;

      const { data = null } = await $api.docs.generateNoticeDeRestitutionHtml({
        path: { noticeDeRestitutionId: options.noticeDeRestitutionId },
      });

      return data as string | null;
    },
    queryKey: noticeDeRestitutionKeys.html({ id: options.noticeDeRestitutionId }),
  });

export function useUpdateNoticeDeRestitutionHtmlMutation(noticeDeRestitutionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ html }: { html: string }) =>
      $api.docs.updateNoticeDeRestitutionHtml({
        body: { html: new Blob([html], { type: 'text/html' }) },
        path: { noticeDeRestitutionId },
      }),
    mutationKey: htmlMutationKeys.noticeDeRestitutionHtml,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
      });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.html({ id: noticeDeRestitutionId }),
      });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.metadata({ id: noticeDeRestitutionId }),
      });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export function useValidateNoticeDeRestitutionMutation(mutation: { noticeDeRestitutionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.validateNoticeDeRestitution({
          path: { noticeDeRestitutionId: mutation.noticeDeRestitutionId },
        }),
      ),

    // validating takes the notice's ordres du jour away from the other drafts, and a refused one has changed meanwhile
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.all() });
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export function useResetNoticeDeRestitutionDocumentMutation(noticeDeRestitutionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => $api.docs.resetNoticeDeRestitutionDocument({ path: { noticeDeRestitutionId } }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
      });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.html({ id: noticeDeRestitutionId }),
      });
      queryClient.invalidateQueries({
        queryKey: noticeDeRestitutionKeys.metadata({ id: noticeDeRestitutionId }),
      });
      queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') });
    },
  });
}

export function useDeleteNoticeDeRestitutionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: { noticeDeRestitutionId: string }) =>
      $api.docs.deleteNoticeDeRestitution({
        path: { noticeDeRestitutionId: mutation.noticeDeRestitutionId },
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() }),
        queryClient.invalidateQueries({
          queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export type RestitutionsResult = {
  failure: { error: unknown; noticeDeRestitutionId: string } | null;
  restitueeIds: string[];
};

export function useRestituerNoticesDeRestitutionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      endTime: { hours: number; minutes: number };
      noticeDeRestitutionIds: readonly string[];
    }): Promise<RestitutionsResult> => {
      const restitueeIds: string[] = [];

      for (const noticeDeRestitutionId of mutation.noticeDeRestitutionIds) {
        try {
          await $api.docs.restituerNoticeDeRestitution({
            body: { endTime: mutation.endTime },
            path: { noticeDeRestitutionId },
          });
          restitueeIds.push(noticeDeRestitutionId);
        } catch (error: unknown) {
          return { failure: { error, noticeDeRestitutionId }, restitueeIds };
        }
      }

      return { failure: null, restitueeIds };
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.restituees() }),
        queryClient.invalidateQueries({ queryKey: noticeDeRestitutionKeys.toRestituer() }),
        queryClient.invalidateQueries({
          queryKey: noticeDeRestitutionKeys.ordresDuJour({ ignore: undefined }),
        }),
        // the mutation knows the notices, not the sessions of their ordres du jour
        queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.allSessionDocs() }),
        queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export const useListNoticesDeRestitutionToRestituerQuery = () =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listNoticesDeRestitutionToRestituer();
      return data;
    },
    queryKey: noticeDeRestitutionKeys.toRestituer(),
  });

export const useListNoticesDeRestitutionRestitueesQuery = (
  query: Partial<{ pageIndex: number; pageSize: number }> = {},
) =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listNoticesDeRestitutionRestituees({
        query: { limit: query.pageSize, page: (query.pageIndex ?? 0) + 1 },
      });

      return data;
    },
    queryKey: noticeDeRestitutionKeys.restituees(query),
  });

export function useOpenNoticeDeRestitutionPdfDocumentMutation() {
  const tab = useTab();
  return useMutation({
    mutationFn: async (mutation: { noticeDeRestitutionId: string }) => {
      const { data } = await $api.docs.detailsNoticeDeRestitutionPdfDocument({
        path: { noticeDeRestitutionId: mutation.noticeDeRestitutionId },
      });

      if (!data) return;
      tab.open(data.url);
    },
  });
}

export const docsKeys = {
  justiceContacts: (query: { search?: string } = {}) => [
    'docs',
    'justiceContacts',
    query.search ? { search: query.search } : undefined,
  ],
  membres: (formation?: 'PARQUET' | 'SIEGE', includeIds?: readonly string[]) =>
    ['docs', 'membres', formation, includeIds?.length ? includeIds : undefined].filter(Boolean),
};

const MINUTES = 60 * 1_000;
export const useDocsMembresQuery = <T = FoundDocsMembresDto | null>(query: {
  formation: FormationEnum | undefined;
  includeIds?: readonly string[];
  select?: (data: FoundDocsMembresDto | null) => T;
}) =>
  useQuery({
    enabled: !!query.formation,
    queryFn: () => {
      if (!query.formation) return null;
      return $api.docs
        .findDocsMembres({
          query: {
            formation: query.formation,
            includeIds: query.includeIds?.length ? [...query.includeIds] : undefined,
          },
        })
        .then(({ data = null }) => data);
    },
    queryKey: docsKeys.membres(query.formation, query.includeIds),
    select: query.select,
    staleTime: 20 * MINUTES,
  });

export const useFindJusticeContacts = (query: { search: string | undefined }) =>
  useQuery({
    queryFn: () =>
      $api.docs
        .searchJusticeContact({
          query: { search: query.search },
        })
        .then(({ data = null }) => data),
    queryKey: docsKeys.justiceContacts(query),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

export function useCreateJusticeContactMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { name: string }) =>
      $api.docs.createJusticeContact({ body: { name: command.name } }).then(({ data = null }) => data),

    onSuccess(data) {
      if (!data) return;

      return queryClient.setQueryData(
        docsKeys.justiceContacts(),
        (justiceContacts: FoundJusticeContactsDto) => {
          if (!justiceContacts) return undefined;

          const { items } = justiceContacts;
          if (!items.some((item) => item.id === data.id)) {
            return { items: items.concat(data) };
          }

          return { items: items.map((item) => (item.id === data.id ? data : item)) };
        },
      );
    },
  });
}
