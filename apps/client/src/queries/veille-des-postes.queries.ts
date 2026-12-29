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
  ListCourDAppelFirstPresidentsData,
  ListCourDeCassationHoldersData,
  ListedCourDAppelFirstPresidentsDto,
  ListedCourDeCassationHoldersDto,
  ListedTribunalJudiciairePresidentsDto,
  ListedVivierDto,
  ListTribunalJudiciairePresidentsData,
  ListVivierOfJuridictionData,
} from '@api/types';

type CourDAppelFirstPresidentsQuery = NonNullable<ListCourDAppelFirstPresidentsData['query']>;
type CourDeCassationHoldersQuery = NonNullable<ListCourDeCassationHoldersData['query']>;
type TribunalJudiciairePresidentsQuery = NonNullable<ListTribunalJudiciairePresidentsData['query']>;
type VivierQuery = NonNullable<ListVivierOfJuridictionData['query']>;

export type CourDAppelFirstPresident = ListedCourDAppelFirstPresidentsDto['items'][number];
export type CourDAppelFirstPresidentsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<CourDAppelFirstPresidentsQuery['sortBy']> }];
type CourDAppelFirstPresidentsList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  search: string;
  sorting: CourDAppelFirstPresidentsSorting;
  statuses: PositionStatus[];
};

export type CourDeCassationHolder = ListedCourDeCassationHoldersDto['items'][number];
export type CourDeCassationPosition = CourDeCassationPositionCount['id'];
export type CourDeCassationPositionCount = ListedCourDeCassationHoldersDto['positions'][number];
export type CourDeCassationVivier = CourDeCassationPositionCount['viviers'][number];
export type CourDeCassationChamber = NonNullable<CourDeCassationVivier['chamber']>['id'];
export type AlertDeadline = AlertDeadlineCount['id'];
export type AlertDeadlineCount = ListedCourDeCassationHoldersDto['deadlines'][number];
export type HolderAlert = CourDeCassationHolder['alerts'][number];
export type HolderStatus = CourDeCassationHolder['status'];
export type PositionAlert = HolderAlert['id'];
export type PositionAlertCount = ListedCourDeCassationHoldersDto['alerts'][number];
export type PositionStatus = CourDeCassationHolder['status']['id'];
export type PositionStatusCount = ListedCourDeCassationHoldersDto['statuses'][number];
export type CommentPreview = NonNullable<CourDeCassationHolder['magistrat']['commentPreview']>;
export type CourDeCassationHoldersSorting =
  | []
  | [{ desc: boolean; id: NonNullable<CourDeCassationHoldersQuery['sortBy']> }];
type CourDeCassationHoldersList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  positions: CourDeCassationPosition[];
  search: string;
  sorting: CourDeCassationHoldersSorting;
  statuses: PositionStatus[];
};

export type TribunalJudiciairePresident = ListedTribunalJudiciairePresidentsDto['items'][number];
export type RessortCount = ListedTribunalJudiciairePresidentsDto['ressorts'][number];
export type TribunalJudiciairePresidentsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<TribunalJudiciairePresidentsQuery['sortBy']> }];
type TribunalJudiciairePresidentsList = {
  alerts: PositionAlert[];
  deadlines: AlertDeadline[];
  ressorts: string[];
  search: string;
  sorting: TribunalJudiciairePresidentsSorting;
  statuses: PositionStatus[];
};

export const COUR_D_APPEL_FIRST_PRESIDENTS_DEFAULT_SORTING: CourDAppelFirstPresidentsSorting = [
  { desc: false, id: 'juridiction' },
];
export const COUR_D_APPEL_FIRST_PRESIDENTS_PAGE_SIZE = 20;
export const COUR_DE_CASSATION_HOLDERS_DEFAULT_SORTING: CourDeCassationHoldersSorting = [
  { desc: false, id: 'name' },
];
export const COUR_DE_CASSATION_HOLDERS_PAGE_SIZE = 20;
export const TRIBUNAL_JUDICIAIRE_PRESIDENTS_DEFAULT_SORTING: TribunalJudiciairePresidentsSorting = [
  { desc: false, id: 'ressort' },
];
export const TRIBUNAL_JUDICIAIRE_PRESIDENTS_PAGE_SIZE = 20;

export type VivierItem = ListedVivierDto['items'][number];
export type VivierMagistratStatus = VivierItem['magistratStatus']['id'];
export type VivierSorting = [] | [{ desc: boolean; id: NonNullable<VivierQuery['sortBy']> }];
export type VivierFilters = {
  magistratStatuses: VivierMagistratStatus[];
  search: string;
  sorting: VivierSorting;
};
/** the head of a juridiction by its code or a post of the Cour de cassation or one of its profiled posts */
export type VivierPost =
  | { juridictionId: string }
  | { chamber: CourDeCassationChamber | null; position: CourDeCassationPosition }
  | { position: CourDeCassationPosition; profiledPostId: string };
type Vivier = VivierFilters & { post: VivierPost };

export function isSameVivierPost(post: VivierPost, other: VivierPost): boolean {
  return hashKey([post]) === hashKey([other]);
}
export const VIVIER_DEFAULT_SORTING: VivierSorting = [{ desc: true, id: 'submittedOn' }];
export const VIVIER_PAGE_SIZE = 20;

export type CommentedPosition = { juridictionId: string } | { magistratId: string };
export type PositionVacancy = NonNullable<FoundPositionVacancyDto['vacancy']>;
export type VacancyReason = FoundPositionVacancyDto['reasons'][number]['id'];

const veilleDesPostesKeys = {
  all: () => ['veilleDesPostes'] as const,
  courDAppelFirstPresidents: (props: CourDAppelFirstPresidentsList) =>
    ['veilleDesPostes', 'courDAppelFirstPresidents', props] as const,
  courDeCassationHolders: (props: CourDeCassationHoldersList) =>
    ['veilleDesPostes', 'courDeCassationHolders', props] as const,
  positionComment: (position: CommentedPosition) => ['veilleDesPostes', 'positionComment', position] as const,
  positionVacancy: (magistratId: string) => ['veilleDesPostes', 'positionVacancy', magistratId] as const,
  tribunalJudiciairePresidents: (props: TribunalJudiciairePresidentsList) =>
    ['veilleDesPostes', 'tribunalJudiciairePresidents', props] as const,
  vivier: (props: Vivier) => ['veilleDesPostes', 'vivier', props] as const,
};

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCourDAppelFirstPresidents(data: InfiniteData<ListedCourDAppelFirstPresidentsDto>) {
  return {
    alerts: data.pages.at(-1)?.alerts ?? [],
    deadlines: data.pages.at(-1)?.deadlines ?? [],
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectCourDeCassationHolders(data: InfiniteData<ListedCourDeCassationHoldersDto>) {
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
export function useUnfilteredCourDAppelFirstPresidentsQuery() {
  return useCourDAppelFirstPresidentsQuery({
    alerts: [],
    deadlines: [],
    search: '',
    sorting: COUR_D_APPEL_FIRST_PRESIDENTS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useCourDAppelFirstPresidentsQuery(props: CourDAppelFirstPresidentsList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listCourDAppelFirstPresidents({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: COUR_D_APPEL_FIRST_PRESIDENTS_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.courDAppelFirstPresidents(props),
    select: selectCourDAppelFirstPresidents,
  });
}

/** every position at once, for the counts: the table asks one position at a time */
export function useUnfilteredCourDeCassationHoldersQuery() {
  return useCourDeCassationHoldersQuery({
    alerts: [],
    deadlines: [],
    positions: [],
    search: '',
    sorting: COUR_DE_CASSATION_HOLDERS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useCourDeCassationHoldersQuery(props: CourDeCassationHoldersList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listCourDeCassationHolders({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: COUR_DE_CASSATION_HOLDERS_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.courDeCassationHolders(props),
    select: selectCourDeCassationHolders,
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectTribunalJudiciairePresidents(data: InfiniteData<ListedTribunalJudiciairePresidentsDto>) {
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
export function useUnfilteredTribunalJudiciairePresidentsQuery() {
  return useTribunalJudiciairePresidentsQuery({
    alerts: [],
    deadlines: [],
    ressorts: [],
    search: '',
    sorting: TRIBUNAL_JUDICIAIRE_PRESIDENTS_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useTribunalJudiciairePresidentsQuery(props: TribunalJudiciairePresidentsList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listTribunalJudiciairePresidents({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: TRIBUNAL_JUDICIAIRE_PRESIDENTS_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.tribunalJudiciairePresidents(props),
    select: selectTribunalJudiciairePresidents,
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
        'juridictionId' in position
          ? await $api.veilleDesPostes.findJuridictionComment({ path: position, throwOnError: true })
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
      if ('juridictionId' in position) {
        await $api.veilleDesPostes.writeJuridictionComment({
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
function selectVivier(data: InfiniteData<ListedVivierDto>) {
  const lastPage = data.pages.at(-1);
  return {
    candidatureCount: lastPage?.candidatureCount ?? 0,
    items: data.pages.flatMap((page) => page.items),
    magistratStatuses: lastPage?.magistratStatuses ?? [],
    post: lastPage?.post,
    totalCount: lastPage?.totalCount ?? 0,
  };
}

function vivierFiltersQuery(filters: VivierFilters) {
  return {
    magistratStatuses: filters.magistratStatuses,
    search: filters.search || undefined,
    sortBy: filters.sorting[0]?.id,
    sortDesc: filters.sorting[0]?.desc ? 'true' : undefined,
  };
}

function courDeCassationPostQuery(post: Exclude<VivierPost, { juridictionId: string }>) {
  return 'profiledPostId' in post
    ? { profiledPostId: post.profiledPostId }
    : { chamber: post.chamber ?? undefined };
}

export function useVivierQuery(props: Vivier) {
  return useInfiniteQuery({
    initialPageParam: 1,
    // the rows stay while a filter loads but never those of another post
    placeholderData: (previous, previousQuery) =>
      previousQuery && isSameVivierPost(previousQuery.queryKey[2].post, props.post) ? previous : undefined,
    queryFn: async ({ pageParam }) => {
      const query = { ...vivierFiltersQuery(props), limit: VIVIER_PAGE_SIZE, page: pageParam };
      const { data } =
        'juridictionId' in props.post
          ? await $api.veilleDesPostes.listVivierOfJuridiction({
              path: { juridictionId: props.post.juridictionId },
              query,
              throwOnError: true,
            })
          : await $api.veilleDesPostes.listVivierOfCourDeCassation({
              path: { position: props.post.position },
              query: { ...query, ...courDeCassationPostQuery(props.post) },
              throwOnError: true,
            });
      return data;
    },
    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
    queryKey: veilleDesPostesKeys.vivier(props),
    select: selectVivier,
    // the page and its table both read the vivier: without it the table would load the first page again
    staleTime: 1_000,
  });
}

/** gives the whole vivier in the default order of the table when `filters` is null */
export function useListVivierAsExcelMutation() {
  return useMutation({
    mutationFn: async (props: {
      filters: VivierFilters | null;
      post: VivierPost;
      signal?: AbortSignal;
    }): Promise<void> => {
      const query = props.filters ? vivierFiltersQuery(props.filters) : {};
      const { data, response } =
        'juridictionId' in props.post
          ? await $api.veilleDesPostes.listVivierOfJuridictionAsExcel({
              parseAs: 'blob',
              path: { juridictionId: props.post.juridictionId },
              query,
            })
          : await $api.veilleDesPostes.listVivierOfCourDeCassationAsExcel({
              parseAs: 'blob',
              path: { position: props.post.position },
              query: { ...query, ...courDeCassationPostQuery(props.post) },
            });
      if (props.signal?.aborted) return;
      saveBlob(data as Blob, fileNameFromResponse(response, 'candidatures-en-cours.xlsx'));
    },
  });
}
