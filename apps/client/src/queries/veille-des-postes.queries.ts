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
  DeclarePosteVacancyDto,
  FoundPosteVacancyDto,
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
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  search: string;
  sorting: CourDAppelFirstPresidentsSorting;
  statuses: PosteStatus[];
};

export type CourDeCassationHolder = ListedCourDeCassationHoldersDto['items'][number];
export type CourDeCassationFonction = CourDeCassationFonctionCount['id'];
export type CourDeCassationFonctionCount = ListedCourDeCassationHoldersDto['fonctions'][number];
export type CourDeCassationVivier = CourDeCassationFonctionCount['viviers'][number];
export type CourDeCassationChamber = NonNullable<CourDeCassationVivier['chamber']>['id'];
export type AlertDeadline = AlertDeadlineCount['id'];
export type AlertDeadlineCount = ListedCourDeCassationHoldersDto['deadlines'][number];
export type HolderAlert = CourDeCassationHolder['alerts'][number];
export type HolderStatus = CourDeCassationHolder['status'];
export type PosteAlert = HolderAlert['id'];
export type PosteAlertCount = ListedCourDeCassationHoldersDto['alerts'][number];
export type PosteStatus = CourDeCassationHolder['status']['id'];
export type PosteStatusCount = ListedCourDeCassationHoldersDto['statuses'][number];
export type CommentPreview = NonNullable<CourDeCassationHolder['magistrat']['commentPreview']>;
export type CourDeCassationHoldersSorting =
  | []
  | [{ desc: boolean; id: NonNullable<CourDeCassationHoldersQuery['sortBy']> }];
type CourDeCassationHoldersList = {
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  fonctions: CourDeCassationFonction[];
  search: string;
  sorting: CourDeCassationHoldersSorting;
  statuses: PosteStatus[];
};

export type TribunalJudiciairePresident = ListedTribunalJudiciairePresidentsDto['items'][number];
export type RessortCount = ListedTribunalJudiciairePresidentsDto['ressorts'][number];
export type TribunalJudiciairePresidentsSorting =
  | []
  | [{ desc: boolean; id: NonNullable<TribunalJudiciairePresidentsQuery['sortBy']> }];
type TribunalJudiciairePresidentsList = {
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  ressorts: string[];
  search: string;
  sorting: TribunalJudiciairePresidentsSorting;
  statuses: PosteStatus[];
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
/** the head of a juridiction by its code or a poste of the Cour de cassation or one of its profiled postes */
export type VivierPoste =
  | { juridictionId: string }
  | { chamber: CourDeCassationChamber | null; fonction: CourDeCassationFonction }
  | { fonction: CourDeCassationFonction; posteProfileId: string };
type Vivier = VivierFilters & { poste: VivierPoste };

export function isSameVivierPoste(poste: VivierPoste, other: VivierPoste): boolean {
  return hashKey([poste]) === hashKey([other]);
}
export const VIVIER_DEFAULT_SORTING: VivierSorting = [{ desc: true, id: 'submittedOn' }];
export const VIVIER_PAGE_SIZE = 20;

export type CommentedPoste = { juridictionId: string } | { magistratId: string };
export type PosteVacancy = NonNullable<FoundPosteVacancyDto['vacancy']>;
export type VacancyReason = FoundPosteVacancyDto['reasons'][number]['id'];

const veilleDesPostesKeys = {
  all: () => ['veilleDesPostes'] as const,
  courDAppelFirstPresidents: (props: CourDAppelFirstPresidentsList) =>
    ['veilleDesPostes', 'courDAppelFirstPresidents', props] as const,
  courDeCassationHolders: (props: CourDeCassationHoldersList) =>
    ['veilleDesPostes', 'courDeCassationHolders', props] as const,
  posteComment: (poste: CommentedPoste) => ['veilleDesPostes', 'posteComment', poste] as const,
  posteVacancy: (magistratId: string) => ['veilleDesPostes', 'posteVacancy', magistratId] as const,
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
    fonctions: data.pages.at(-1)?.fonctions ?? [],
    items: data.pages.flatMap((page) => page.items),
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

/** every poste at once, for the counts: the table asks one poste at a time */
export function useUnfilteredCourDeCassationHoldersQuery() {
  return useCourDeCassationHoldersQuery({
    alerts: [],
    deadlines: [],
    fonctions: [],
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
          fonctions: props.fonctions,
          limit: COUR_DE_CASSATION_HOLDERS_PAGE_SIZE,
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
  return veilleDesPostesKeys.posteVacancy(magistratId);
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

export function useDeclarePosteVacancyMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async ({
      files,
      magistratId,
      ...form
    }: DeclarePosteVacancyDto['form'] & { files: File[]; magistratId: string }) => {
      await $api.veilleDesPostes.declarePosteVacancy({
        body: { files, form: multipartJson(form satisfies DeclarePosteVacancyDto['form']) },
        path: { magistratId },
        throwOnError: true,
      });
    },
    onSettled,
  });
}

export function useOpenPosteVacancyAttachmentMutation() {
  return useMutation({
    mutationFn: async (path: { fileId: string; magistratId: string }): Promise<string> => {
      const { data } = await $api.veilleDesPostes.openPosteVacancyAttachment({ path, throwOnError: true });
      return data.url;
    },
  });
}

function posteVacancyQuery(magistratId: string) {
  return {
    queryFn: async () => {
      const { data } = await $api.veilleDesPostes.findPosteVacancy({
        path: { magistratId },
        throwOnError: true,
      });
      return data;
    },
    queryKey: veilleDesPostesKeys.posteVacancy(magistratId),
  };
}

function posteCommentQuery(poste: CommentedPoste) {
  return {
    queryFn: async () => {
      const { data } =
        'juridictionId' in poste
          ? await $api.veilleDesPostes.findJuridictionComment({ path: poste, throwOnError: true })
          : await $api.veilleDesPostes.findPosteComment({ path: poste, throwOnError: true });
      return data;
    },
    queryKey: veilleDesPostesKeys.posteComment(poste),
  };
}

export function usePosteCommentQuery(poste: CommentedPoste) {
  return useQuery(posteCommentQuery(poste));
}

export function usePosteVacancyQuery(magistratId: string) {
  return useQuery(posteVacancyQuery(magistratId));
}

/** the postes the side panel can move to: read ahead to show them at once */
export function usePrefetchedPostePanels(
  postes: readonly { commented: CommentedPoste; magistratId: string | null }[],
) {
  useQueries({
    queries: postes.flatMap(({ commented, magistratId }) => [
      posteCommentQuery(commented),
      ...(magistratId ? [posteVacancyQuery(magistratId)] : []),
    ]),
  });
}

export function useRemovePosteVacancyAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async (path: { fileId: string; magistratId: string }) => {
      await $api.veilleDesPostes.removePosteVacancyAttachment({ path, throwOnError: true });
    },
    onSettled,
  });
}

export function useRenamePosteVacancyAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async ({ name, ...path }: { fileId: string; magistratId: string; name: string }) => {
      await $api.veilleDesPostes.renamePosteVacancyAttachment({
        body: { name },
        path,
        throwOnError: true,
      });
    },
    onSettled,
  });
}

export function useWithdrawPosteVacancyMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(vacancyPanelOf);
  return useMutation({
    mutationFn: async (path: { magistratId: string }) => {
      await $api.veilleDesPostes.withdrawPosteVacancy({ path, throwOnError: true });
    },
    onSettled,
  });
}

export function useWritePosteCommentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(({ poste }: { poste: CommentedPoste }) =>
    veilleDesPostesKeys.posteComment(poste),
  );
  return useMutation({
    mutationFn: async ({ comment, poste }: { comment: string; poste: CommentedPoste }) => {
      if ('juridictionId' in poste) {
        await $api.veilleDesPostes.writeJuridictionComment({
          body: { comment },
          path: poste,
          throwOnError: true,
        });
      } else {
        await $api.veilleDesPostes.writePosteComment({
          body: { comment },
          path: poste,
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
    poste: lastPage?.poste,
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

function courDeCassationPosteQuery(poste: Exclude<VivierPoste, { juridictionId: string }>) {
  return 'posteProfileId' in poste
    ? { posteProfileId: poste.posteProfileId }
    : { chamber: poste.chamber ?? undefined };
}

export function useVivierQuery(props: Vivier) {
  return useInfiniteQuery({
    initialPageParam: 1,
    // the rows stay while a filter loads but never those of another poste
    placeholderData: (previous, previousQuery) =>
      previousQuery && isSameVivierPoste(previousQuery.queryKey[2].poste, props.poste) ? previous : undefined,
    queryFn: async ({ pageParam }) => {
      const query = { ...vivierFiltersQuery(props), limit: VIVIER_PAGE_SIZE, page: pageParam };
      const { data } =
        'juridictionId' in props.poste
          ? await $api.veilleDesPostes.listVivierOfJuridiction({
              path: { juridictionId: props.poste.juridictionId },
              query,
              throwOnError: true,
            })
          : await $api.veilleDesPostes.listVivierOfCourDeCassation({
              path: { fonction: props.poste.fonction },
              query: { ...query, ...courDeCassationPosteQuery(props.poste) },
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
      poste: VivierPoste;
      signal?: AbortSignal;
    }): Promise<void> => {
      const query = props.filters ? vivierFiltersQuery(props.filters) : {};
      const { data, response } =
        'juridictionId' in props.poste
          ? await $api.veilleDesPostes.listVivierOfJuridictionAsExcel({
              parseAs: 'blob',
              path: { juridictionId: props.poste.juridictionId },
              query,
            })
          : await $api.veilleDesPostes.listVivierOfCourDeCassationAsExcel({
              parseAs: 'blob',
              path: { fonction: props.poste.fonction },
              query: { ...query, ...courDeCassationPosteQuery(props.poste) },
            });
      if (props.signal?.aborted) return;
      saveBlob(data as Blob, fileNameFromResponse(response, 'candidatures-en-cours.xlsx'));
    },
  });
}
