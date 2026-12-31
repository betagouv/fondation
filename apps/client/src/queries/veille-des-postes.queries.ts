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
  DeclareVacancePosteDto,
  FoundVacancePosteDto,
  ListedMagistratsCourDeCassationDto,
  ListedPremiersPresidentsCourDAppelDto,
  ListedPresidentsTribunalJudiciaireDto,
  ListedVivierDto,
  ListMagistratsCourDeCassationData,
  ListPremiersPresidentsCourDAppelData,
  ListPresidentsTribunalJudiciaireData,
  ListVivierOfJuridictionData,
} from '@api/types';

type PremiersPresidentsCourDAppelQuery = NonNullable<ListPremiersPresidentsCourDAppelData['query']>;
type MagistratsCourDeCassationQuery = NonNullable<ListMagistratsCourDeCassationData['query']>;
type PresidentsTribunalJudiciaireQuery = NonNullable<ListPresidentsTribunalJudiciaireData['query']>;
type VivierQuery = NonNullable<ListVivierOfJuridictionData['query']>;

export type PremierPresidentCourDAppel = ListedPremiersPresidentsCourDAppelDto['items'][number];
export type PremiersPresidentsCourDAppelSorting =
  | []
  | [{ desc: boolean; id: NonNullable<PremiersPresidentsCourDAppelQuery['sortBy']> }];
type PremiersPresidentsCourDAppelList = {
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  search: string;
  sorting: PremiersPresidentsCourDAppelSorting;
  statuses: PosteStatus[];
};

export type MagistratCourDeCassation = ListedMagistratsCourDeCassationDto['items'][number];
export type CourDeCassationFonction = CourDeCassationFonctionCount['id'];
export type CourDeCassationFonctionCount = ListedMagistratsCourDeCassationDto['fonctions'][number];
export type CourDeCassationVivier = CourDeCassationFonctionCount['viviers'][number];
export type CourDeCassationChambre = NonNullable<CourDeCassationVivier['chambre']>['id'];
export type AlertDeadline = AlertDeadlineCount['id'];
export type AlertDeadlineCount = ListedMagistratsCourDeCassationDto['deadlines'][number];
export type MagistratAlert = MagistratCourDeCassation['alerts'][number];
export type DetailedPosteStatus = MagistratCourDeCassation['status'];
export type PosteAlert = MagistratAlert['id'];
export type PosteAlertCount = ListedMagistratsCourDeCassationDto['alerts'][number];
export type PosteStatus = MagistratCourDeCassation['status']['id'];
export type PosteStatusCount = ListedMagistratsCourDeCassationDto['statuses'][number];
export type CommentPreview = NonNullable<MagistratCourDeCassation['magistrat']['commentPreview']>;
export type MagistratsCourDeCassationSorting =
  | []
  | [{ desc: boolean; id: NonNullable<MagistratsCourDeCassationQuery['sortBy']> }];
type MagistratsCourDeCassationList = {
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  fonctions: CourDeCassationFonction[];
  search: string;
  sorting: MagistratsCourDeCassationSorting;
  statuses: PosteStatus[];
};

export type PresidentTribunalJudiciaire = ListedPresidentsTribunalJudiciaireDto['items'][number];
export type RessortCount = ListedPresidentsTribunalJudiciaireDto['ressorts'][number];
export type PresidentsTribunalJudiciaireSorting =
  | []
  | [{ desc: boolean; id: NonNullable<PresidentsTribunalJudiciaireQuery['sortBy']> }];
type PresidentsTribunalJudiciaireList = {
  alerts: PosteAlert[];
  deadlines: AlertDeadline[];
  ressorts: string[];
  search: string;
  sorting: PresidentsTribunalJudiciaireSorting;
  statuses: PosteStatus[];
};

export const PREMIERS_PRESIDENTS_COUR_D_APPEL_DEFAULT_SORTING: PremiersPresidentsCourDAppelSorting = [
  { desc: false, id: 'juridiction' },
];
export const PREMIERS_PRESIDENTS_COUR_D_APPEL_PAGE_SIZE = 20;
export const MAGISTRATS_COUR_DE_CASSATION_DEFAULT_SORTING: MagistratsCourDeCassationSorting = [
  { desc: false, id: 'name' },
];
export const MAGISTRATS_COUR_DE_CASSATION_PAGE_SIZE = 20;
export const PRESIDENTS_TRIBUNAL_JUDICIAIRE_DEFAULT_SORTING: PresidentsTribunalJudiciaireSorting = [
  { desc: false, id: 'ressort' },
];
export const PRESIDENTS_TRIBUNAL_JUDICIAIRE_PAGE_SIZE = 20;

export type VivierItem = ListedVivierDto['items'][number];
export type VivierMagistratStatus = VivierItem['magistratStatus']['id'];
export type VivierSorting = [] | [{ desc: boolean; id: NonNullable<VivierQuery['sortBy']> }];
export type VivierFilters = {
  magistratStatuses: VivierMagistratStatus[];
  search: string;
  sorting: VivierSorting;
};
export type VivierPoste =
  | { juridictionId: string }
  | { chambre: CourDeCassationChambre | null; fonction: CourDeCassationFonction }
  | { fonction: CourDeCassationFonction; posteProfileId: string };
type Vivier = VivierFilters & { poste: VivierPoste };

export function isSameVivierPoste(poste: VivierPoste, other: VivierPoste): boolean {
  return hashKey([poste]) === hashKey([other]);
}
export const VIVIER_DEFAULT_SORTING: VivierSorting = [{ desc: true, id: 'submittedOn' }];
export const VIVIER_PAGE_SIZE = 20;

export type VacancePoste = NonNullable<FoundVacancePosteDto['vacance']>;
/** a vacance is declared on a magistrat and one poste: a juridiction has a poste per grade */
export type MagistratPoste = { magistratId: string; posteId: number };
/** the magistrats of the Cour de cassation share their fonctions: each one is commented on their own */
export type CommentedPoste = { juridictionId: string } | MagistratPoste;
export type VacanceReason = FoundVacancePosteDto['reasons'][number]['id'];

const veilleDesPostesKeys = {
  all: () => ['veilleDesPostes'] as const,
  magistratsCourDeCassation: (props: MagistratsCourDeCassationList) =>
    ['veilleDesPostes', 'magistratsCourDeCassation', props] as const,
  posteComment: (poste: CommentedPoste) => ['veilleDesPostes', 'posteComment', poste] as const,
  premiersPresidentsCourDAppel: (props: PremiersPresidentsCourDAppelList) =>
    ['veilleDesPostes', 'premiersPresidentsCourDAppel', props] as const,
  presidentsTribunalJudiciaire: (props: PresidentsTribunalJudiciaireList) =>
    ['veilleDesPostes', 'presidentsTribunalJudiciaire', props] as const,
  vacancePoste: ({ magistratId, posteId }: MagistratPoste) =>
    ['veilleDesPostes', 'vacancePoste', magistratId, posteId] as const,
  vivier: (props: Vivier) => ['veilleDesPostes', 'vivier', props] as const,
};

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectPremiersPresidentsCourDAppel(data: InfiniteData<ListedPremiersPresidentsCourDAppelDto>) {
  return {
    alerts: data.pages.at(-1)?.alerts ?? [],
    deadlines: data.pages.at(-1)?.deadlines ?? [],
    items: data.pages.flatMap((page) => page.items),
    statuses: data.pages.at(-1)?.statuses ?? [],
    totalCount: data.pages.at(-1)?.totalCount ?? 0,
  };
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectMagistratsCourDeCassation(data: InfiniteData<ListedMagistratsCourDeCassationDto>) {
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
export function useUnfilteredPremiersPresidentsCourDAppelQuery() {
  return usePremiersPresidentsCourDAppelQuery({
    alerts: [],
    deadlines: [],
    search: '',
    sorting: PREMIERS_PRESIDENTS_COUR_D_APPEL_DEFAULT_SORTING,
    statuses: [],
  });
}

export function usePremiersPresidentsCourDAppelQuery(props: PremiersPresidentsCourDAppelList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listPremiersPresidentsCourDAppel({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: PREMIERS_PRESIDENTS_COUR_D_APPEL_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.premiersPresidentsCourDAppel(props),
    select: selectPremiersPresidentsCourDAppel,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
  });
}

/** every poste at once, for the counts: the table asks one poste at a time */
export function useUnfilteredMagistratsCourDeCassationQuery() {
  return useMagistratsCourDeCassationQuery({
    alerts: [],
    deadlines: [],
    fonctions: [],
    search: '',
    sorting: MAGISTRATS_COUR_DE_CASSATION_DEFAULT_SORTING,
    statuses: [],
  });
}

export function useMagistratsCourDeCassationQuery(props: MagistratsCourDeCassationList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listMagistratsCourDeCassation({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          fonctions: props.fonctions,
          limit: MAGISTRATS_COUR_DE_CASSATION_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.magistratsCourDeCassation(props),
    select: selectMagistratsCourDeCassation,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
  });
}

/** @warning must stay stable, tanstack only reuses the selection when the function identity does not change */
function selectPresidentsTribunalJudiciaire(data: InfiniteData<ListedPresidentsTribunalJudiciaireDto>) {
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
export function useUnfilteredPresidentsTribunalJudiciaireQuery() {
  return usePresidentsTribunalJudiciaireQuery({
    alerts: [],
    deadlines: [],
    ressorts: [],
    search: '',
    sorting: PRESIDENTS_TRIBUNAL_JUDICIAIRE_DEFAULT_SORTING,
    statuses: [],
  });
}

export function usePresidentsTribunalJudiciaireQuery(props: PresidentsTribunalJudiciaireList) {
  return useInfiniteQuery({
    initialPageParam: 1,
    placeholderData: (previous) => previous,
    queryFn: async ({ pageParam }) => {
      const { data } = await $api.veilleDesPostes.listPresidentsTribunalJudiciaire({
        query: {
          alerts: props.alerts,
          deadlines: props.deadlines,
          limit: PRESIDENTS_TRIBUNAL_JUDICIAIRE_PAGE_SIZE,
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
    queryKey: veilleDesPostesKeys.presidentsTribunalJudiciaire(props),
    select: selectPresidentsTribunalJudiciaire,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
  });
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

export function useDeclareVacancePosteMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(veilleDesPostesKeys.vacancePoste);
  return useMutation({
    mutationFn: async ({
      files,
      magistratId,
      posteId,
      ...form
    }: DeclareVacancePosteDto['form'] & MagistratPoste & { files: File[] }) => {
      await $api.veilleDesPostes.declareVacancePoste({
        body: { files, form: multipartJson(form satisfies DeclareVacancePosteDto['form']) },
        path: { magistratId, posteId },
        throwOnError: true,
      });
    },
    onSettled,
  });
}

export function useOpenVacancePosteAttachmentMutation() {
  return useMutation({
    mutationFn: async (path: MagistratPoste & { fileId: string }): Promise<string> => {
      const { data } = await $api.veilleDesPostes.openVacancePosteAttachment({ path, throwOnError: true });
      return data.url;
    },
  });
}

function vacancePosteQuery(poste: MagistratPoste) {
  return {
    queryFn: async () => {
      const { data } = await $api.veilleDesPostes.findVacancePoste({ path: poste, throwOnError: true });
      return data;
    },
    queryKey: veilleDesPostesKeys.vacancePoste(poste),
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

export function useVacancePosteQuery(poste: MagistratPoste) {
  return useQuery(vacancePosteQuery(poste));
}

/** the postes the side panel can move to: read ahead to show them at once */
export function usePrefetchedPostePanels(
  postes: readonly { commented: CommentedPoste; vacance: MagistratPoste | null }[],
) {
  useQueries({
    queries: postes.flatMap(({ commented, vacance }) => [
      posteCommentQuery(commented),
      ...(vacance ? [vacancePosteQuery(vacance)] : []),
    ]),
  });
}

export function useRemoveVacancePosteAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(veilleDesPostesKeys.vacancePoste);
  return useMutation({
    mutationFn: async (path: MagistratPoste & { fileId: string }) => {
      await $api.veilleDesPostes.removeVacancePosteAttachment({ path, throwOnError: true });
    },
    onSettled,
  });
}

export function useRenameVacancePosteAttachmentMutation() {
  const onSettled = useInvalidatingVeilleDesPostes(veilleDesPostesKeys.vacancePoste);
  return useMutation({
    mutationFn: async ({ name, ...path }: MagistratPoste & { fileId: string; name: string }) => {
      await $api.veilleDesPostes.renameVacancePosteAttachment({
        body: { name },
        path,
        throwOnError: true,
      });
    },
    onSettled,
  });
}

/**
 * unlike those given to mutate, these are called before the vacance is read again and even once the panel moved to
 * another poste
 */
export function useWithdrawVacancePosteMutation({
  onError,
  onSuccess,
}: {
  onError: () => void;
  onSuccess: () => void;
}) {
  const onSettled = useInvalidatingVeilleDesPostes(veilleDesPostesKeys.vacancePoste);
  return useMutation({
    mutationFn: async (path: MagistratPoste) => {
      await $api.veilleDesPostes.withdrawVacancePoste({ path, throwOnError: true });
    },
    onError,
    onSettled,
    onSuccess,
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
    : { chambre: poste.chambre ?? undefined };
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
    queryKey: veilleDesPostesKeys.vivier(props),
    select: selectVivier,
    // the page and its table both read the vivier: without it the table would load the first page again
    staleTime: 1_000,

    // after queryFn, which TypeScript reads first to infer the type of lastPage
    getNextPageParam: (lastPage) => lastPage.nextPageIndex,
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
