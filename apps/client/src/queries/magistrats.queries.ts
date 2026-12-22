import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { withValidationError } from '@/utils/validation-error';
import * as $api from '@api/sdk';
import type {
  ListedMagistratEmailsDto,
  ListedMagistratPhoneNumbersDto,
  ListedUnrecognisedMagistratEmailsDto,
  ListUnrecognisedMagistratEmailsData,
  SearchMagistratsResponseDto,
} from '@api/types';

import { auditionKeys } from './auditions.queries';

export type MagistratPhoneNumber = ListedMagistratPhoneNumbersDto['items'][number];
export type MagistratEmail = ListedMagistratEmailsDto['items'][number];
export type MagistratAttachedEmail = Extract<MagistratEmail, { source: 'FONDATION' }>;
export type FoundMagistrat = SearchMagistratsResponseDto['items'][number];
export type UnrecognisedMagistratEmail = ListedUnrecognisedMagistratEmailsDto['items'][number];
export type UnrecognisedMagistratEmailsSorting = [
  { desc: boolean; id: NonNullable<NonNullable<ListUnrecognisedMagistratEmailsData['query']>['sortBy']> },
];

export const MAGISTRAT_SEARCH_MIN_LENGTH = 2;
const UNRECOGNISED_EMAILS_PAGE_SIZE = 20;

const magistratKeys = {
  // an address attached to a magistrat also changes the page of the one sharing it in LOLFI
  allMagistratEmails: () => ['magistratEmails'] as const,
  magistratEmails: ({ magistratId }: { magistratId: string }) =>
    ['magistratEmails', { magistratId }] as const,
  magistratDetails: (props: { magistratId: string }) => ['magistratDetails', props] as const,
  magistratNominationFiles: (props: { magistratId: string }) => ['magistratNominationFiles', props] as const,
  magistratObservations: (props: { magistratId: string }) => ['magistratObservations', props] as const,
  magistratPhoneNumbers: (props: { magistratId: string }) => ['magistratPhoneNumbers', props] as const,
  magistratSearch: (props: { ignore?: readonly string[]; search: string }) =>
    ['magistratSearch', props] as const,
  unrecognisedEmails: () => ['unrecognisedMagistratEmails'] as const,
  unrecognisedEmailsSortedBy: (sorting: UnrecognisedMagistratEmailsSorting) =>
    ['unrecognisedMagistratEmails', sorting] as const,
};

export function useMagistratDetailsQuery(props: { magistratId: string | undefined }) {
  return useQuery({
    enabled: !!props.magistratId,
    queryFn: async () => {
      const { data } = await $api.magistrats.detailMagistrat({
        path: { magistratId: props.magistratId ?? '' },
      });
      return data ?? null;
    },
    queryKey: magistratKeys.magistratDetails({ magistratId: props.magistratId ?? '' }),
  });
}

export function useMagistratSearchQuery(props: { ignore?: readonly string[]; search: string }) {
  return useInfiniteQuery({
    enabled: props.search.length >= MAGISTRAT_SEARCH_MIN_LENGTH,
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.magistrats.searchMagistrats({
        query: { ignore: props.ignore?.join(',') || undefined, page: pageParam, search: props.search },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex ?? null,
    queryKey: magistratKeys.magistratSearch(props),
  });
}

export function useMagistratNominationFilesQuery(props: { magistratId: string | undefined }) {
  return useInfiniteQuery({
    enabled: !!props.magistratId,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.magistrats.listMagistratNominationFiles({
        path: { magistratId: props.magistratId ?? '' },
        query: { page: pageParam },
      });
      return data ?? null;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage?.nextPageIndex ?? null,
    queryKey: magistratKeys.magistratNominationFiles({ magistratId: props.magistratId ?? '' }),
  });
}

export function useMagistratObservationsQuery(props: { magistratId: string | undefined }) {
  return useInfiniteQuery({
    enabled: !!props.magistratId,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.magistrats.listMagistratObservations({
        path: { magistratId: props.magistratId ?? '' },
        query: { page: pageParam },
      });
      return data ?? null;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage?.nextPageIndex ?? null,
    queryKey: magistratKeys.magistratObservations({ magistratId: props.magistratId ?? '' }),
  });
}

export function useMagistratPhoneNumbersQuery(props: { magistratId: string }) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.magistrats.listMagistratPhoneNumbers({ path: props, throwOnError: true });
      return data.items;
    },
    queryKey: magistratKeys.magistratPhoneNumbers(props),
  });
}

export function useAddMagistratPhoneNumberMutation(props: { magistratId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { label: string | null; number: string }) =>
      withValidationError(() => $api.magistrats.addMagistratPhoneNumber({ body, path: props })),
    // the auditions show the latest saved number of each magistrat
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: magistratKeys.magistratPhoneNumbers(props) }),
      ]),
  });
}

export function useUpdateMagistratPhoneNumberMutation(props: { magistratId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      phoneNumberId,
      ...body
    }: {
      label: string | null;
      number: string;
      phoneNumberId: string;
    }) =>
      withValidationError(() =>
        $api.magistrats.updateMagistratPhoneNumber({ body, path: { ...props, phoneNumberId } }),
      ),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: magistratKeys.magistratPhoneNumbers(props) }),
      ]),
  });
}

export function useDeleteMagistratPhoneNumberMutation(props: { magistratId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (phoneNumberId: string) =>
      $api.magistrats.deleteMagistratPhoneNumber({ path: { ...props, phoneNumberId } }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: auditionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: magistratKeys.magistratPhoneNumbers(props) }),
      ]),
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectUnrecognisedMagistratEmails(data: InfiniteData<ListedUnrecognisedMagistratEmailsDto>) {
  return { items: data.pages.flatMap((page) => page.items), totalCount: data.pages.at(-1)?.totalCount ?? 0 };
}

export const UNRECOGNISED_MAGISTRAT_EMAILS_DEFAULT_SORTING: UnrecognisedMagistratEmailsSorting = [
  { desc: true, id: 'lastAttemptAt' },
];

export function useUnrecognisedMagistratEmailsCountQuery(props: { enabled: boolean }) {
  return useUnrecognisedMagistratEmailsQuery(UNRECOGNISED_MAGISTRAT_EMAILS_DEFAULT_SORTING, props).data
    ?.totalCount;
}

export function useUnrecognisedMagistratEmailsQuery(
  sorting: UnrecognisedMagistratEmailsSorting,
  props: { enabled: boolean } = { enabled: true },
) {
  return useInfiniteQuery({
    enabled: props.enabled,
    initialPageParam: 1,
    // the rows stay while the sort changes rather than giving way to the loader
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.magistrats.listUnrecognisedMagistratEmails({
        query: {
          limit: UNRECOGNISED_EMAILS_PAGE_SIZE,
          page: pageParam,
          sortBy: sorting[0].id,
          sortDesc: sorting[0].desc ? 'true' : undefined,
        },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: magistratKeys.unrecognisedEmailsSortedBy(sorting),
    select: selectUnrecognisedMagistratEmails,
  });
}

/** not awaited: the callbacks of a row would wait for a refreshed list that no longer holds it */
function useInvalidatingUnrecognisedEmails() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: magistratKeys.unrecognisedEmails() });
}

export function useAttachUnrecognisedMagistratEmailMutation() {
  return useMutation({
    mutationFn: ({ id, magistratId }: { id: string; magistratId: string }) =>
      withValidationError(() =>
        $api.magistrats.attachUnrecognisedMagistratEmail({
          body: { magistratId },
          path: { id },
          throwOnError: true,
        }),
      ),
    onSettled: useInvalidatingAfterAttachment(),
  });
}

function useInvalidatingAfterAttachment() {
  const queryClient = useQueryClient();
  const invalidateUnrecognisedEmails = useInvalidatingUnrecognisedEmails();
  return () => {
    invalidateUnrecognisedEmails();
    void queryClient.invalidateQueries({ queryKey: magistratKeys.allMagistratEmails() });
  };
}

export function useMagistratEmailsQuery(props: { magistratId: string }) {
  return useQuery({
    queryFn: async () => {
      const { data } = await $api.magistrats.listMagistratEmails({
        path: { magistratId: props.magistratId },
        throwOnError: true,
      });
      return data.items;
    },
    queryKey: magistratKeys.magistratEmails(props),
  });
}

export function useDetachMagistratEmailMutation(props: { magistratId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attachedEmailId: string) =>
      withValidationError(() =>
        $api.magistrats.detachMagistratEmail({
          path: { attachedEmailId, magistratId: props.magistratId },
          throwOnError: true,
        }),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: magistratKeys.allMagistratEmails() }),
  });
}

export function useDismissUnrecognisedMagistratEmailMutation() {
  return useMutation({
    mutationFn: (id: string) =>
      withValidationError(() =>
        $api.magistrats.dismissUnrecognisedMagistratEmail({ path: { id }, throwOnError: true }),
      ),
    onSettled: useInvalidatingUnrecognisedEmails(),
  });
}
