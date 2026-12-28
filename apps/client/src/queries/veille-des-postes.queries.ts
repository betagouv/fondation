import {
  hashKey,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { fileNameFromResponse, saveBlob } from '@/utils/file.utils';
import { multipartJson } from '@/utils/multipart-json';
import * as $api from '@api/sdk';
import type {
  DeclarePositionVacancyDto,
  FoundPositionVacancyDto,
  ListCourtOfAppealFirstPresidentsData,
  ListCourtOfCassationHoldersData,
  ListCourtPoolApplicationsData,
  ListedCourtOfAppealFirstPresidentsDto,
  ListedCourtOfCassationHoldersDto,
  ListedJudicialCourtPresidentsDto,
  ListedPoolApplicationsDto,
  ListJudicialCourtPresidentsData,
} from '@api/types';

type CourtOfAppealFirstPresidentsQuery = NonNullable<ListCourtOfAppealFirstPresidentsData['query']>;
type CourtOfCassationHoldersQuery = NonNullable<ListCourtOfCassationHoldersData['query']>;
type CourtPoolQuery = NonNullable<ListCourtPoolApplicationsData['query']>;
type JudicialCourtPresidentsQuery = NonNullable<ListJudicialCourtPresidentsData['query']>;

export type CourtOfAppealFirstPresident = ListedCourtOfAppealFirstPresidentsDto['items'][number];
export type CourtOfAppealFirstPresidentsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<CourtOfAppealFirstPresidentsQuery['sortBy']> }];
type CourtOfAppealFirstPresidentsList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  search: string;
  sorting: CourtOfAppealFirstPresidentsSorting;
  statuses: PositionStatus[];
};

export type CourtOfCassationHolder = ListedCourtOfCassationHoldersDto['items'][number];
export type CourtOfCassationPosition = CourtOfCassationPositionCount['id'];
export type CourtOfCassationPositionCount = ListedCourtOfCassationHoldersDto['positions'][number];
export type CourtOfCassationPool = CourtOfCassationPositionCount['pools'][number];
export type CourtOfCassationChamber = NonNullable<CourtOfCassationPool['chamber']>['id'];
export type AlertDeadline = AlertDeadlineCount['id'];
export type AlertDeadlineCount = ListedCourtOfCassationHoldersDto['deadlines'][number];
export type HolderAlert = CourtOfCassationHolder['alerts'][number];
export type HolderStatus = CourtOfCassationHolder['status'];
export type PositionAlert = HolderAlert['id'];
export type PositionAlertCount = ListedCourtOfCassationHoldersDto['alerts'][number];
export type PositionStatus = CourtOfCassationHolder['status']['id'];
export type PositionStatusCount = ListedCourtOfCassationHoldersDto['statuses'][number];
export type CommentPreview = NonNullable<CourtOfCassationHolder['magistrat']['commentPreview']>;
export type CourtOfCassationHoldersSorting =
  | []
  | [{ desc: boolean; id: NonNullable<CourtOfCassationHoldersQuery['sortBy']> }];
type CourtOfCassationHoldersList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  positions: CourtOfCassationPosition[];
  search: string;
  sorting: CourtOfCassationHoldersSorting;
  statuses: PositionStatus[];
};

export type JudicialCourtPresident = ListedJudicialCourtPresidentsDto['items'][number];
export type RessortCount = ListedJudicialCourtPresidentsDto['ressorts'][number];
export type JudicialCourtPresidentsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<JudicialCourtPresidentsQuery['sortBy']> }];
type JudicialCourtPresidentsList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  ressorts: string[];
  search: string;
  sorting: JudicialCourtPresidentsSorting;
  statuses: PositionStatus[];
};

export const COURT_OF_APPEAL_FIRST_PRESIDENTS_DEFAULT_SORTING: CourtOfAppealFirstPresidentsSorting = [
  { desc: false, id: 'court' },
];
export const COURT_OF_APPEAL_FIRST_PRESIDENTS_PAGE_SIZE = 20;
export const COURT_OF_CASSATION_HOLDERS_DEFAULT_SORTING: CourtOfCassationHoldersSorting = [
  { desc: false, id: 'name' },
];
export const COURT_OF_CASSATION_HOLDERS_PAGE_SIZE = 20;
export const JUDICIAL_COURT_PRESIDENTS_DEFAULT_SORTING: JudicialCourtPresidentsSorting = [
  { desc: false, id: 'ressort' },
];
export const JUDICIAL_COURT_PRESIDENTS_PAGE_SIZE = 20;

export type PoolApplication = ListedPoolApplicationsDto['items'][number];
export type PoolMagistratStatus = PoolApplication['magistratStatus']['id'];
export type CourtPoolSorting = [] | [{ desc: boolean; id: NonNullable<CourtPoolQuery['sortBy']> }];
export type CourtPoolFilters = {
  magistratStatuses: PoolMagistratStatus[];
  search: string;
  sorting: CourtPoolSorting;
};
/** the head of a court by its code or a post of the Cour de cassation or one of its profiled posts */
export type PoolPost =
  | { courtId: string }
  | { chamber: CourtOfCassationChamber | null; position: CourtOfCassationPosition }
  | { position: CourtOfCassationPosition; profiledPostId: string };
type CourtPool = CourtPoolFilters & { post: PoolPost };

export function isSamePoolPost(post: PoolPost, other: PoolPost): boolean {
  return hashKey([post]) === hashKey([other]);
}
export const COURT_POOL_DEFAULT_SORTING: CourtPoolSorting = [{ desc: true, id: 'submittedOn' }];
export const COURT_POOL_PAGE_SIZE = 20;

export type CommentedPosition = { courtId: string } | { magistratId: string };
export type PositionVacancy = NonNullable<FoundPositionVacancyDto['vacancy']>;
export type VacancyReason = FoundPositionVacancyDto['reasons'][number]['id'];

const veilleDesPostesKeys = {
  all: () => ['veilleDesPostes'] as const,
  courtOfAppealFirstPresidents: (props: CourtOfAppealFirstPresidentsList) =>
    ['veilleDesPostes', 'courtOfAppealFirstPresidents', props] as const,
  courtOfCassationHolders: (props: CourtOfCassationHoldersList) =>
    ['veilleDesPostes', 'courtOfCassationHolders', props] as const,
  courtPool: (props: CourtPool) => ['veilleDesPostes', 'courtPool', props] as const,
  judicialCourtPresidents: (props: JudicialCourtPresidentsList) =>
    ['veilleDesPostes', 'judicialCourtPresidents', props] as const,
  positionComment: (position: CommentedPosition) => ['veilleDesPostes', 'positionComment', position] as const,
  positionVacancy: (magistratId: string) => ['veilleDesPostes', 'positionVacancy', magistratId] as const,
};

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCourtOfAppealFirstPresidents(data: InfiniteData<ListedCourtOfAppealFirstPresidentsDto>) {
  return {
    alerts: data.pages.at(-1)?.alerts ?? [],
    deadlines: data.pages.at(-1)?.deadlines ?? [],
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCourtOfCassationHolders(data: InfiniteData<ListedCourtOfCassationHoldersDto>) {
  return {
    alerts: data.pages.at(-1)?.alerts ?? [],
    deadlines: data.pages.at(-1)?.deadlines ?? [],
    items: data.pages.flatMap((page) => page.items),
    positions: data.pages.at(-1)?.positions ?? [],
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** the same as the unfiltered table, so that both share one request */
export function useUnfilteredCourtOfAppealFirstPresidentsQuery() {
  return useCourtOfAppealFirstPresidentsQuery({
    alerts: [],
    deadlines: [],
    search: '',
    sorting: COURT_OF_APPEAL_FIRST_PRESIDENTS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useCourtOfAppealFirstPresidentsQuery(props: CourtOfAppealFirstPresidentsList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listCourtOfAppealFirstPresidents({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: COURT_OF_APPEAL_FIRST_PRESIDENTS_PAGE_SIZE,
          page: pageParam,
          search: props.search || undefined,
          sortBy: props.sorting[0]?.id,
          sortDesc: props.sorting[0]?.desc ? 'true' : undefined,
          statuses: props.statuses,
        },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: veilleDesPostesKeys.courtOfAppealFirstPresidents(props),
    select: selectCourtOfAppealFirstPresidents,
  });
}

/** every position at once, for the counts: the table asks one position at a time */
export function useUnfilteredCourtOfCassationHoldersQuery() {
  return useCourtOfCassationHoldersQuery({
    alerts: [],
    deadlines: [],
    positions: [],
    search: '',
    sorting: COURT_OF_CASSATION_HOLDERS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useCourtOfCassationHoldersQuery(props: CourtOfCassationHoldersList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listCourtOfCassationHolders({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: COURT_OF_CASSATION_HOLDERS_PAGE_SIZE,
          page: pageParam,
          positions: props.positions,
          search: props.search || undefined,
          sortBy: props.sorting[0]?.id,
          sortDesc: props.sorting[0]?.desc ? 'true' : undefined,
          statuses: props.statuses,
        },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: veilleDesPostesKeys.courtOfCassationHolders(props),
    select: selectCourtOfCassationHolders,
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectJudicialCourtPresidents(data: InfiniteData<ListedJudicialCourtPresidentsDto>) {
  return {
    alerts: data.pages.at(-1)?.alerts ?? [],
    deadlines: data.pages.at(-1)?.deadlines ?? [],
    items: data.pages.flatMap((page) => page.items),
    ressorts: data.pages.at(-1)?.ressorts ?? [],
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** the same as the unfiltered table, so that both share one request */
export function useUnfilteredJudicialCourtPresidentsQuery() {
  return useJudicialCourtPresidentsQuery({
    alerts: [],
    deadlines: [],
    ressorts: [],
    search: '',
    sorting: JUDICIAL_COURT_PRESIDENTS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useJudicialCourtPresidentsQuery(props: JudicialCourtPresidentsList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listJudicialCourtPresidents({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: JUDICIAL_COURT_PRESIDENTS_PAGE_SIZE,
          page: pageParam,
          ressorts: props.ressorts,
          search: props.search || undefined,
          sortBy: props.sorting[0]?.id,
          sortDesc: props.sorting[0]?.desc ? 'true' : undefined,
          statuses: props.statuses,
        },
        throwOnError: true,
      });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: veilleDesPostesKeys.judicialCourtPresidents(props),
    select: selectJudicialCourtPresidents,
  });
}

function vacancyPanelOf({ magistratId }: { magistratId: string }) {
  return veilleDesPostesKeys.positionVacancy(magistratId);
}

/** the mutation waits for the part of the panel it changed: the tables follow in the background as they are long to reload */
function useInvalidatingVeilleDesPostes<Variables>(panelKeyOf: (variables: Variables) => readonly unknown[]) {
  const queryClient = useQueryClient();
  return (_data: unknown, _error: unknown, variables: Variables) => {
    const panel = panelKeyOf(variables);
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryHash !== hashKey(panel),
      queryKey: veilleDesPostesKeys.all(),
    });
    return queryClient.invalidateQueries({ queryKey: panel });
  };
}

export function useDeclarePositionVacancyMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async ({
      files,
      magistratId,
      ...form
    }: DeclarePositionVacancyDto['form'] & { files: File[]; magistratId: string }) => {
      await $api.veilleDesPostes.declarePositionVacancy({
        body: { files, form: multipartJson(form satisfies DeclarePositionVacancyDto['form']) },
        path: { magistratId },
        throwOnError: true,
      });
    },
    onSettled,
  });
}

export function useOpenPositionVacancyAttachmentMutation() {
  return useMutation({
    mutationFn: async (path: { fileId: string; magistratId: string }): Promise<string> => {
      const { data } = await $api.veilleDesPostes.openPositionVacancyAttachment({ path, throwOnError: true });
      return data.url;
    },
  });
}

function positionVacancyQuery(magistratId: string) {
  return {
    queryFn: async () => {
      const { data } = await $api.veilleDesPostes.findPositionVacancy({
        path: { magistratId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: veilleDesPostesKeys.positionVacancy(magistratId),
  };
}

function positionCommentQuery(position: CommentedPosition) {
  return {
    queryFn: async () => {
      const { data } =
        'courtId' in position
          ? await $api.veilleDesPostes.findCourtComment({ path: position, throwOnError: true })
          : await $api.veilleDesPostes.findPositionComment({ path: position, throwOnError: true });
      return data;
    },
    queryKey: veilleDesPostesKeys.positionComment(position),
  };
}

export function usePositionCommentQuery(position: CommentedPosition) {
  return useQuery(positionCommentQuery(position));
}

export function usePositionVacancyQuery(magistratId: string) {
  return useQuery(positionVacancyQuery(magistratId));
}

/** the positions the side panel can move to: read ahead to show them at once */
export function usePrefetchedPositionPanels(
  positions: readonly { commented: CommentedPosition; magistratId: string | null }[],
) {
  useQueries({
    queries: positions.flatMap(({ commented, magistratId }) => [
      positionCommentQuery(commented),
      ...(magistratId ? [positionVacancyQuery(magistratId)] : []),
    ]),
  });
}

export function useRemovePositionVacancyAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async (path: { fileId: string; magistratId: string }) => {
      await $api.veilleDesPostes.removePositionVacancyAttachment({ path, throwOnError: true });
    },
    onSettled,
  });
}

export function useRenamePositionVacancyAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async ({ name, ...path }: { fileId: string; magistratId: string; name: string }) => {
      await $api.veilleDesPostes.renamePositionVacancyAttachment({
        body: { name },
        path,
        throwOnError: true,
      });
    },
    onSettled,
  });
}

export function useWithdrawPositionVacancyMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async (path: { magistratId: string }) => {
      await $api.veilleDesPostes.withdrawPositionVacancy({ path, throwOnError: true });
    },
    onSettled,
  });
}

export function useWritePositionCommentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(({ position }: { position: CommentedPosition }) =>
    veilleDesPostesKeys.positionComment(position),
  );
  return useMutation({
    mutationFn: async ({ comment, position }: { comment: string; position: CommentedPosition }) => {
      if ('courtId' in position) {
        await $api.veilleDesPostes.writeCourtComment({
          body: { comment },
          path: position,
          throwOnError: true,
        });
      } else {
        await $api.veilleDesPostes.writePositionComment({
          body: { comment },
          path: position,
          throwOnError: true,
        });
      }
    },
    onSettled,
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCourtPool(data: InfiniteData<ListedPoolApplicationsDto>) {
  const lastPage = data.pages.at(-1);
  return {
    applicationCount: lastPage?.applicationCount ?? 0,
    items: data.pages.flatMap((page) => page.items),
    magistratStatuses: lastPage?.magistratStatuses ?? [],
    post: lastPage?.post,
    totalCount: lastPage?.totalCount ?? 0,
  };
}

function courtPoolFiltersQuery(filters: CourtPoolFilters) {
  return {
    magistratStatuses: filters.magistratStatuses,
    search: filters.search || undefined,
    sortBy: filters.sorting[0]?.id,
    sortDesc: filters.sorting[0]?.desc ? 'true' : undefined,
  };
}

function courtOfCassationPostQuery(post: Exclude<PoolPost, { courtId: string }>) {
  return 'profiledPostId' in post
    ? { profiledPostId: post.profiledPostId }
    : { chamber: post.chamber ?? undefined };
}

export function useCourtPoolQuery(props: CourtPool) {
  return useInfiniteQuery({
    initialPageParam: 1,
    // the rows stay while a filter loads but never those of another post
    placeholderData: (previous, previousQuery) =>
      previousQuery && isSamePoolPost(previousQuery.queryKey[2].post, props.post) ? previous : undefined,
    queryFn: async ({ pageParam }) => {
      const query = { ...courtPoolFiltersQuery(props), limit: COURT_POOL_PAGE_SIZE, page: pageParam };
      const { data } =
        'courtId' in props.post
          ? await $api.veilleDesPostes.listCourtPoolApplications({
              path: { courtId: props.post.courtId },
              query,
              throwOnError: true,
            })
          : await $api.veilleDesPostes.listCourtOfCassationPoolApplications({
              path: { position: props.post.position },
              query: { ...query, ...courtOfCassationPostQuery(props.post) },
              throwOnError: true,
            });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: veilleDesPostesKeys.courtPool(props),
    select: selectCourtPool,
    // the page and its table both read the pool: without it the table would load the first page again
    staleTime: 1_000,
  });
}

/** without filters, the whole pool in the order the table opens on */
export function useListCourtPoolApplicationsAsExcelMutation() {
  return useMutation({
    mutationFn: async (props: {
      filters: CourtPoolFilters | null;
      post: PoolPost;
      signal?: AbortSignal;
    }): Promise<void> => {
      const query = props.filters ? courtPoolFiltersQuery(props.filters) : {};
      const { data, response } =
        'courtId' in props.post
          ? await $api.veilleDesPostes.listCourtPoolApplicationsAsExcel({
              parseAs: 'blob',
              path: { courtId: props.post.courtId },
              query,
            })
          : await $api.veilleDesPostes.listCourtOfCassationPoolApplicationsAsExcel({
              parseAs: 'blob',
              path: { position: props.post.position },
              query: { ...query, ...courtOfCassationPostQuery(props.post) },
            });
      if (props.signal?.aborted) return;
      saveBlob(data as Blob, fileNameFromResponse(response, 'candidatures-en-cours.xlsx'));
    },
  });
}
