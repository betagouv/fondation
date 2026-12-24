import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import { useTab } from '@/shared/hooks/useTab';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { withValidationError } from '@/utils/validation-error';
import * as $api from '@api/sdk';
import type { FoundDocsMembersDto, FoundJusticeContactsDto } from '@api/types';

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
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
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
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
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
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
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
  presentationPlanHtml: ['docs', 'updatePresentationPlanHtml'] as const,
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
      await queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
      await queryClient.invalidateQueries({ queryKey: presentationPlanKeys.all() });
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
      await queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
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

export const useDetailsSessionOfficialReportsMutation = () =>
  useMutation({
    mutationFn: async (command: { officialReportId: string; sessionId: string }) => {
      const { data, response } = await $api.docs.detailsSessionOfficialReport({
        path: { officialReportId: command.officialReportId, sessionId: command.sessionId },
      });

      if (!data) throw new Error(`official report document unavailable (${response?.status})`);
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
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
    },
  });
}

export const officialReportKeys = {
  all: <const T extends unknown[]>(...parts: T) => ['officialReport', ...parts] as const,

  details: (id: string | null | undefined) => officialReportKeys.all(id),

  document: (id: string) => officialReportKeys.all(id, 'document'),

  html: (id: string) => officialReportKeys.all(id, 'html'),

  listOrdresDuJour: (query: { ignoreOfficialReportId?: string; sessionId: string }) =>
    officialReportKeys.all('listOrdresDuJour', query.sessionId, query.ignoreOfficialReportId),

  listSecretairesDeSeance: () => officialReportKeys.all('listSecretairesDeSeance'),
};

export const useListOrdresDuJourForNewOfficialReportQuery = (query: {
  ignoreOfficialReportId?: string;
  sessionId: string;
}) =>
  useQuery({
    queryFn: () =>
      $api.docs
        .listOrdresDuJourForNewOfficialReport({
          path: { sessionId: query.sessionId },
          query: { ignoreOfficialReportId: query.ignoreOfficialReportId },
        })
        .then(({ data = null }) => data),
    queryKey: officialReportKeys.listOrdresDuJour(query),
  });

export const useListSecretairesDeSeanceQuery = () =>
  useQuery({
    queryFn: () => $api.docs.listSecretairesDeSeance().then(({ data = null }) => data),
    queryKey: officialReportKeys.listSecretairesDeSeance(),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

export function useCreateOfficialReportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      hasRenunciation: boolean;
      justiceDepartmentContactId: string;
      members: string[];
      ordreDuJourId: string;
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      sessionId: string;
      sessionMeetingDate: { year: number; month: number; day: number };
      sessionMeetingEndingTime: { hours: number; minutes: number };
      sessionMeetingTime: { hours: number; minutes?: number };
    }) =>
      $api.docs
        .createOfficialReport({
          body: {
            absentMemberIds: command.members as [string, ...string[]],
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
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
    },
  });
}

export const useOfficialReportHtmlQuery = (query: { id: string | undefined }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .generateOfficialReportHtml({
          parseAs: 'text',
          path: { officialReportId: query.id! },
        })
        .then(({ data }) => (data ?? null) as string | null),
    queryKey: officialReportKeys.html(query.id ?? ''),
  });

export const useOfficialReportDocumentQuery = (query: { id: string | undefined | null }) =>
  useQuery({
    enabled: !!query.id,
    queryFn: () =>
      $api.docs
        .detailsOfficialReportDocument({ path: { officialReportId: query.id! } })
        .then(({ data = null }) => data),
    queryKey: officialReportKeys.document(query.id ?? ''),
  });

export function useEditOfficialReportFileNoteMutation(mutation: {
  officialReportId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { html: string; nominationFileId: string }) =>
      $api.docs
        .editOfficialReportFileNote({
          body: { html: command.html },
          path: { nominationFileId: command.nominationFileId, officialReportId: mutation.officialReportId },
        })
        .then(({ data }) => data!),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all(mutation.officialReportId) });
    },
  });
}

export function useDeleteOfficialReportFileNoteMutation(mutation: {
  officialReportId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { nominationFileId: string }) =>
      $api.docs.deleteOfficialReportFileNote({
        path: { nominationFileId: command.nominationFileId, officialReportId: mutation.officialReportId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all(mutation.officialReportId) });
    },
  });
}

export function useResetOfficialReportFileNoteMutation(mutation: {
  officialReportId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: { nominationFileId: string }) =>
      $api.docs.resetOfficialReportFileNote({
        path: { nominationFileId: command.nominationFileId, officialReportId: mutation.officialReportId },
      }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all(mutation.officialReportId) });
    },
  });
}

export function useValidateOfficialReportMutation(mutation: { officialReportId: string; sessionId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.validateOfficialReport({ path: { officialReportId: mutation.officialReportId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId),
      });
      await queryClient.invalidateQueries({
        queryKey: sessionKeys.listSessionNominationFiles({ sessionId: mutation.sessionId }),
      });
      await queryClient.invalidateQueries({ queryKey: officialReportKeys.all(mutation.officialReportId) });
    },
  });
}

export function useDiscardOfficialReportDraftMutation(mutation: {
  officialReportId: string;
  sessionId: string;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() =>
        $api.docs.discardOfficialReportDraft({ path: { officialReportId: mutation.officialReportId } }),
      ),

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(mutation.sessionId) });
      await queryClient.invalidateQueries({ queryKey: officialReportKeys.all(mutation.officialReportId) });
    },
  });
}

export function useDeleteOfficialReportMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mutation: { officialReportId: string }) =>
      $api.docs.deleteOfficialReport({ path: { officialReportId: mutation.officialReportId } }),

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.isSessionReadyForDocGeneration(sessionId),
      });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
    },
  });
}

export const useDetailsOfficialReportQuery = (query: { officialReportId: string | undefined | null }) =>
  useQuery({
    enabled: !!query.officialReportId,
    queryFn: async () => {
      if (!query.officialReportId) return;

      const { data = null } = await $api.docs.detailsOfficialReport({
        path: { officialReportId: query.officialReportId },
      });
      return data;
    },
    queryKey: officialReportKeys.details(query.officialReportId),
  });

export function useUpdateOfficialReportMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: {
      hasRenunciation: boolean;
      justiceDepartmentContactId: string;
      members: string[];
      officialReportId: string;
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      sessionMeetingDate: { year: number; month: number; day: number };
      sessionMeetingEndingTime: { hours: number; minutes?: number };
      sessionMeetingTime: { hours: number; minutes?: number };
    }) =>
      $api.docs
        .updateOfficialReport({
          body: {
            absentMemberIds: command.members as [string, ...string[]],
            hasRenunciation: command.hasRenunciation,
            justiceDepartmentContactId: command.justiceDepartmentContactId,
            presidentDeSeanceId: command.presidentDeSeanceId,
            secretaireDeSeanceId: command.secretaireDeSeanceId,
            sessionMeetingDate: command.sessionMeetingDate,
            sessionMeetingEndingTime: command.sessionMeetingEndingTime,
            sessionMeetingTime: command.sessionMeetingTime,
          },
          path: { officialReportId: command.officialReportId },
        })
        .then(({ data }) => data!),

    onSettled: (_data, _error, { officialReportId }) => {
      queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.detailSession({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: sessionKeys.listSessionNominationFiles({ sessionId }) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.details(officialReportId) });
    },
  });
}

export const presentationPlanKeys = {
  all: () => ['justicePresentationPlan'] as const,
  nonPresented: () => ['justicePresentationPlan', 'nonPresented'] as const,
  planHtml: (query: { id: string | undefined | null }) =>
    ['justicePresentationPlan', 'html', query.id ?? undefined] as const,
  planMetadata: (query: { id: string | undefined | null }) =>
    ['justicePresentationPlan', 'metadata', query.id ?? undefined] as const,
  planOrdresDuJour: (query: { ignore: string | null | undefined }) =>
    ['justicePresentationPlan', 'ordresDuJour', query.ignore || undefined] as const,
  presented: (query: { pageIndex?: number; pageSize?: number } = {}) =>
    ['justicePresentationPlan', 'presented', query.pageIndex, query.pageSize] as const,
};

export const useListPresentationPlansOrdresDuJourQuery = (
  options: { ignorePlanId?: string | undefined | null } = {},
) =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listPresentationPlanOrdresDuJour({
        query: { ignore: options.ignorePlanId ?? undefined },
      });
      return data;
    },
    queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: options.ignorePlanId }),
  });

export function useCreateJusticePresentationPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      absentMembers: string[];
      date: { year: number; month: number; day: number };
      hasRenunciation: boolean;
      justiceContactId: string;
      ordresDuJour: { comment: string | null; id: string }[];
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      time: { hours: number; minutes: number };
    }) =>
      $api.docs.createJusticePresentationPlan({
        body: body,
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() }),
        queryClient.invalidateQueries({
          queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export function useUpdateJusticePresentationPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      absentMembers: string[];
      date: { year: number; month: number; day: number };
      hasRenunciation: boolean;
      id: string;
      justiceContactId: string;
      ordresDuJour: { comment: string | null; id: string }[];
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      time: { hours: number; minutes: number };
    }) =>
      $api.docs.updateJusticePresentationPlan({
        body,
        path: { planId: body.id },
      }),
    onSettled: (_data, _error, { id }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() }),
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planMetadata({ id }) }),
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planHtml({ id }) }),
        queryClient.invalidateQueries({
          queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export const useJusticePresentationPlanMetadataQuery = (options: {
  presentationPlanId: string | undefined | null;
}) =>
  useQuery({
    enabled: !!options.presentationPlanId,
    queryFn: async () => {
      if (!options.presentationPlanId) return null;
      const { data = null } = await $api.docs.detailsPresentationPlanMetadata({
        path: { planId: options.presentationPlanId },
      });

      return data;
    },
    queryKey: presentationPlanKeys.planMetadata({ id: options.presentationPlanId }),
  });

export const useJusticePresentationPlanHtmlQuery = (options: {
  presentationPlanId: string | undefined | null;
}) =>
  useQuery({
    enabled: !!options.presentationPlanId,
    queryFn: async () => {
      if (!options.presentationPlanId) return null;

      const { data = null } = await $api.docs.generatePresentationPlanHtml({
        path: { planId: options.presentationPlanId },
      });

      return data as string | null;
    },
    queryKey: presentationPlanKeys.planHtml({ id: options.presentationPlanId }),
  });

export function useUpdatePresentationPlanHtmlMutation(planId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ html }: { html: string }) =>
      $api.docs.updatePresentationPlanHtml({
        body: { html: new Blob([html], { type: 'text/html' }) },
        path: { planId },
      }),
    mutationKey: htmlMutationKeys.presentationPlanHtml,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() });
      queryClient.invalidateQueries({
        queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
      });
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planHtml({ id: planId }) });
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planMetadata({ id: planId }) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
    },
  });
}

export function useValidatePresentationPlanMutation(mutation: { planId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      withValidationError(() => $api.docs.validatePresentationPlan({ path: { planId: mutation.planId } })),

    // validating takes the notice's ordres du jour away from the other drafts, and a refused one has changed meanwhile
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: presentationPlanKeys.all() });
      await queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
    },
  });
}

export function useResetPresentationPlanDocumentMutation(planId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => $api.docs.resetPresentationPlanDocument({ path: { planId } }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() });
      queryClient.invalidateQueries({
        queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
      });
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planHtml({ id: planId }) });
      queryClient.invalidateQueries({ queryKey: presentationPlanKeys.planMetadata({ id: planId }) });
      queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') });
    },
  });
}

export function useDeleteJusticePresentationPlanMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mutation: { presentationPlanId: string }) =>
      $api.docs.deleteJusticePresentationPlan({ path: { planId: mutation.presentationPlanId } }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() }),
        queryClient.invalidateQueries({
          queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
        }),
        queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export type PresentedPlansResult = {
  failure: { error: unknown; planId: string } | null;
  presentedIds: string[];
};

export function usePresentPlansMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mutation: {
      endTime: { hours: number; minutes: number };
      planIds: readonly string[];
    }): Promise<PresentedPlansResult> => {
      const presentedIds: string[] = [];

      for (const planId of mutation.planIds) {
        try {
          await $api.docs.presentPlan({ body: { endTime: mutation.endTime }, path: { planId } });
          presentedIds.push(planId);
        } catch (error: unknown) {
          return { failure: { error, planId }, presentedIds };
        }
      }

      return { failure: null, presentedIds };
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.presented() }),
        queryClient.invalidateQueries({ queryKey: presentationPlanKeys.nonPresented() }),
        queryClient.invalidateQueries({
          queryKey: presentationPlanKeys.planOrdresDuJour({ ignore: undefined }),
        }),
        // the mutation knows the notices, not the sessions of their ordres du jour
        queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.allSessionDocs() }),
        queryClient.invalidateQueries({ queryKey: officialReportKeys.all('listOrdresDuJour') }),
      ]),
  });
}

export const useListNonPresentedPlansQuery = () =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listNonPresentedPlans();
      return data;
    },
    queryKey: presentationPlanKeys.nonPresented(),
  });

export const useListPresentedPlansQuery = (query: Partial<{ pageIndex: number; pageSize: number }> = {}) =>
  useQuery({
    queryFn: async () => {
      const { data = null } = await $api.docs.listPresentedPlans({
        query: { limit: query.pageSize, page: (query.pageIndex ?? 0) + 1 },
      });

      return data;
    },
    queryKey: presentationPlanKeys.presented(query),
  });

export function useOpenJusticePresentationPlanPdfDocumentMutation() {
  const tab = useTab();
  return useMutation({
    mutationFn: async (mutation: { planId: string }) => {
      const { data } = await $api.docs.detailsJusticePresentationPlanPdfDocument({
        path: { planId: mutation.planId },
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
  members: (formation?: 'PARQUET' | 'SIEGE', includeIds?: readonly string[]) =>
    ['docs', 'members', formation, includeIds?.length ? includeIds : undefined].filter(Boolean),
};

const MINUTES = 60 * 1_000;
export const useDocsMembersQuery = <T = FoundDocsMembersDto | null>(query: {
  formation: FormationEnum | undefined;
  includeIds?: readonly string[];
  select?: (data: FoundDocsMembersDto | null) => T;
}) =>
  useQuery({
    enabled: !!query.formation,
    queryFn: () => {
      if (!query.formation) return null;
      return $api.docs
        .findDocsMembers({
          query: {
            formation: query.formation,
            includeIds: query.includeIds?.length ? [...query.includeIds] : undefined,
          },
        })
        .then(({ data = null }) => data);
    },
    queryKey: docsKeys.members(query.formation, query.includeIds),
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
