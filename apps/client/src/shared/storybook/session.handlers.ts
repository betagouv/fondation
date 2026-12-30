import { http, HttpResponse } from 'msw';

import { GradeEnum } from '@/shared/enums/grade.enum';
import type {
  CountedUnaffectedFilesDto,
  DetailedAffectationHistoryDto,
  DocGenerationSessionReadinessDto,
  FoundOrdreDuJourPropositions,
  ListedCurrentlyAffectedRapporteursDto,
  ListedMembreSessionRapportsDto,
  NominationFilesStatusCountDto,
  PaginatedMembreListItemDto,
  PaginatedNominationFiles,
} from '@api/types';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

type ListedMembre = PaginatedMembreListItemDto['items'][number];

type OrdreDuJourIneligibleProposition = FoundOrdreDuJourPropositions['ineligible'][number];

export type SessionDataset = {
  affectationHistory?: DetailedAffectationHistoryDto;
  files: readonly SessionNominationFile[];
  isOrdreDuJourEligibilityUnavailable?: boolean;
  membreRapports?: ListedMembreSessionRapportsDto['items'];
  membres?: readonly ListedMembre[];
  ordreDuJourEligiblePropositionIds?: readonly string[];
  ordreDuJourIneligiblePropositions?: readonly OrdreDuJourIneligibleProposition[];
};

const DEFAULT_PAGE_SIZE = 100;

const NO_VALUE = 'null';

/** mirrors `gradeEnumToSortableTargetedGrade` on the API which the list query sorts on */
const SORTABLE_TARGETED_GRADE: Record<GradeEnum, number> = {
  G1: 32,
  G2: 31,
  G3: 30,
  G3sup: 29,
  HH: 10,
  I: 20,
  II: 30,
  MH: 37,
};

const sortValues = {
  fileNumber: (file: SessionNominationFile) => file.content.numeroDeDossier ?? 0,
  name: (file: SessionNominationFile) => file.content.nomMagistrat,
  targetedGrade: (file: SessionNominationFile) =>
    file.content.gradeCible ? SORTABLE_TARGETED_GRADE[file.content.gradeCible] : 0,
  targetedPoste: (file: SessionNominationFile) => file.content.posteCible ?? '',
};

function isSortable(sortBy: string | null): sortBy is keyof typeof sortValues {
  return !!sortBy && sortBy in sortValues;
}

function compare(a: number | string, b: number | string) {
  return a > b ? 1 : a < b ? -1 : 0;
}

function matchesSearch(file: SessionNominationFile, search: string) {
  return [file.content.nomMagistrat, file.content.posteCible, `${file.content.numeroDeDossier}`].some(
    (value) => value?.toLowerCase().includes(search),
  );
}

function matchesAny(values: readonly string[], selected: readonly string[]) {
  return (values.length ? values : [NO_VALUE]).some((value) => selected.includes(value));
}

function matchesFilters(file: SessionNominationFile, query: URLSearchParams) {
  const search = query.get('search')?.trim().toLowerCase();
  const priorities = query.getAll('priorities');
  const rapporteurIds = query.getAll('rapporteurIds');
  const outcomes = query.get('outcomes')?.split(',').filter(Boolean) ?? [];
  const nominationFileIds = query.getAll('nominationFileIds');
  const fileRapporteurIds = file.rapporteurs.map(({ id }) => id);

  if (nominationFileIds.length && !nominationFileIds.includes(file.id)) return false;
  if (query.get('missingEvaluation') === 'true' && !file.missingEvaluation) return false;
  if (search && !matchesSearch(file, search)) return false;
  if (priorities.length && !matchesAny(file.priorities, priorities)) return false;
  if (rapporteurIds.length && !matchesAny(fileRapporteurIds, rapporteurIds)) return false;
  if (outcomes.length && !outcomes.includes(file.content.outcome?.value ?? NO_VALUE)) return false;

  return true;
}

/**
 * Serves the whole session screen from in-memory datasets keyed by session id: the paginated list applies
 * the search, the filters, the sorting and the pagination, and the surrounding widgets count that same list.
 *
 * @warning a docs page renders every story against the same worker, so the dataset must come from the
 * requested session rather than from a per-story `msw.use()`, which the last rendered story would win.
 */
export function makeSessionHandlers(sessions: Record<string, SessionDataset>) {
  const datasetOf = (sessionId: string | readonly string[] | undefined): SessionDataset =>
    sessions[String(sessionId)] ?? { files: [] };

  const allMembres = [
    ...new Map(
      Object.values(sessions)
        .flatMap(({ membres = [] }) => membres)
        .map((membre) => [membre.id, membre]),
    ).values(),
  ];

  return [
    http.get('*/api/sessions/v2/:sessionId/files', ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      const filtered = datasetOf(params.sessionId).files.filter((file) => matchesFilters(file, query));

      const sortBy = query.get('sortBy');
      const direction = query.get('sortDesc') === 'true' ? -1 : 1;
      const valueOf = isSortable(sortBy) ? sortValues[sortBy] : sortValues.fileNumber;
      const sorted = [...filtered].sort(
        (a, b) =>
          compare(valueOf(a), valueOf(b)) * direction ||
          compare(sortValues.fileNumber(a), sortValues.fileNumber(b)),
      );

      const limit = Number(query.get('limit')) || DEFAULT_PAGE_SIZE;
      const page = Number(query.get('page')) || 1;

      return HttpResponse.json<PaginatedNominationFiles>({
        currentPageIndex: page,
        items: sorted.slice((page - 1) * limit, page * limit),
        nextPageIndex: page * limit < sorted.length ? page + 1 : undefined,
        totalCount: sorted.length,
      });
    }),

    http.get('*/api/sessions/v2/:sessionId/files/status-counts', ({ params }) => {
      const { files } = datasetOf(params.sessionId);

      return HttpResponse.json<NominationFilesStatusCountDto>({
        inProgress: files.filter(({ content, rapporteurs }) => rapporteurs.length && !content.outcome).length,
        missingEvaluation: files.filter(({ missingEvaluation }) => missingEvaluation).length,
        missingEvaluationWithComment: files.filter(
          ({ missingEvaluation, missingEvaluationComment }) =>
            missingEvaluation && !!missingEvaluationComment,
        ).length,
        total: files.length,
        unaffected: files.filter(({ rapporteurs }) => !rapporteurs.length).length,
        withOutcome: files.filter(({ content }) => !!content.outcome).length,
      });
    }),

    http.get('*/api/sessions/v2/:sessionId/files/rapporteurs/versions/history', ({ params }) => {
      const { affectationHistory } = datasetOf(params.sessionId);

      return HttpResponse.json<DetailedAffectationHistoryDto>(
        affectationHistory ?? {
          lastPublished: null,
          pending: { openedAt: '2026-09-24T08:00:00.000Z', openedBy: null, version: 1 },
          status: 'NEVER_PUBLISHED',
        },
      );
    }),

    http.get('*/api/sessions/v2/:sessionId/files/rapporteurs/versions/last/unaffected-count', ({ params }) =>
      HttpResponse.json<CountedUnaffectedFilesDto>({
        count: datasetOf(params.sessionId).files.filter(({ rapporteurs }) => !rapporteurs.length).length,
      }),
    ),

    http.get('*/api/sessions/v2/:sessionId/files/rapporteurs/versions/last/membres', ({ params }) =>
      HttpResponse.json<ListedCurrentlyAffectedRapporteursDto>({
        items: [
          ...new Map(
            datasetOf(params.sessionId)
              .files.flatMap(({ rapporteurs }) => rapporteurs)
              .map((rapporteur) => [rapporteur.id, rapporteur]),
          ).values(),
        ],
      }),
    ),

    http.get(
      '*/api/membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/rapports',
      ({ params }) =>
        HttpResponse.json<ListedMembreSessionRapportsDto>({
          items: datasetOf(params.sessionId).membreRapports ?? [],
        }),
    ),

    http.get('*/api/docs/v1/sessions/:sessionId/propositions', ({ params }) => {
      const {
        ordreDuJourEligiblePropositionIds,
        ordreDuJourIneligiblePropositions,
        files,
        isOrdreDuJourEligibilityUnavailable,
      } = datasetOf(params.sessionId);
      if (isOrdreDuJourEligibilityUnavailable) return HttpResponse.error();

      const ineligible: readonly OrdreDuJourIneligibleProposition[] =
        ordreDuJourIneligiblePropositions ??
        files
          .filter(
            ({ id }) =>
              !!ordreDuJourEligiblePropositionIds && !ordreDuJourEligiblePropositionIds.includes(id),
          )
          .map(({ content, id }) => ({
            id,
            reason: content.status.value === 'DSJ_RESTITUE' ? 'RESTITUE' : 'UNIDENTIFIED',
          }));
      const unidentifiedIds = new Set(
        ineligible.flatMap(({ id, reason }) => (reason === 'UNIDENTIFIED' ? [id] : [])),
      );

      return HttpResponse.json<FoundOrdreDuJourPropositions>({
        ineligible: [...ineligible],
        // like the API, an unidentified file is never an item, one restitué stays one
        items: files.flatMap(({ content, id, rapporteurs }) =>
          unidentifiedIds.has(id) || !content.detectedMagistratId || content.numeroDeDossier === null
            ? []
            : [
                {
                  id,
                  magistrat: { name: content.nomMagistrat },
                  number: content.numeroDeDossier,
                  rapporteurs: rapporteurs.map((rapporteur) => ({ id: rapporteur.id })),
                },
              ],
        ),
      });
    }),

    http.get('*/api/docs/v1/sessions/:sessionId/readiness', ({ params }) =>
      HttpResponse.json<DocGenerationSessionReadinessDto>({
        canCreateOrdreDuJour: datasetOf(params.sessionId).files.length > 0,
        canCreateProcesVerbal: false,
        isReady: datasetOf(params.sessionId).files.length > 0,
        ordreDuJourBlocker: null,
        ordreDuJourWarning: null,
        procesVerbalBlocker: { ordresDuJour: [], reason: 'NO_ORDRE_DU_JOUR' },
      }),
    ),

    http.get('*/api/membres/v1', () =>
      HttpResponse.json<PaginatedMembreListItemDto>({
        currentPageIndex: 1,
        items: allMembres,
        totalCount: allMembres.length,
      }),
    ),
  ];
}
