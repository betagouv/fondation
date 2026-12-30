import { http, HttpResponse } from 'msw';

import { GradeEnum } from '@/shared/enums/grade.enum';
import type {
  CountedUnaffectedPropositionsDto,
  DetailedAffectationHistoryDto,
  DocGenerationSessionReadinessDto,
  FoundOrdreDuJourPropositions,
  ListedCurrentlyAffectedRapporteursDto,
  ListedMembreSessionRapportsDto,
  PaginatedMembreListItemDto,
  PaginatedPropositions,
  PropositionsStatusCountDto,
} from '@api/types';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

type ListedMembre = PaginatedMembreListItemDto['items'][number];

type OrdreDuJourIneligibleProposition = FoundOrdreDuJourPropositions['ineligible'][number];

export type SessionDataset = {
  affectationHistory?: DetailedAffectationHistoryDto;
  isOrdreDuJourEligibilityUnavailable?: boolean;
  membreRapports?: ListedMembreSessionRapportsDto['items'];
  membres?: readonly ListedMembre[];
  ordreDuJourEligiblePropositionIds?: readonly string[];
  ordreDuJourIneligiblePropositions?: readonly OrdreDuJourIneligibleProposition[];
  propositions: readonly SessionProposition[];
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
  name: (proposition: SessionProposition) => proposition.content.nomMagistrat,
  propositionNumber: (proposition: SessionProposition) => proposition.content.numeroDeProposition ?? 0,
  targetedGrade: (proposition: SessionProposition) =>
    proposition.content.gradeCible ? SORTABLE_TARGETED_GRADE[proposition.content.gradeCible] : 0,
  targetedPoste: (proposition: SessionProposition) => proposition.content.posteCible ?? '',
};

function isSortable(sortBy: string | null): sortBy is keyof typeof sortValues {
  return !!sortBy && sortBy in sortValues;
}

function compare(a: number | string, b: number | string) {
  return a > b ? 1 : a < b ? -1 : 0;
}

function matchesSearch(proposition: SessionProposition, search: string) {
  return [
    proposition.content.nomMagistrat,
    proposition.content.posteCible,
    `${proposition.content.numeroDeProposition}`,
  ].some((value) => value?.toLowerCase().includes(search));
}

function matchesAny(values: readonly string[], selected: readonly string[]) {
  return (values.length ? values : [NO_VALUE]).some((value) => selected.includes(value));
}

function matchesFilters(proposition: SessionProposition, query: URLSearchParams) {
  const search = query.get('search')?.trim().toLowerCase();
  const priorities = query.getAll('priorities');
  const rapporteurIds = query.getAll('rapporteurIds');
  const outcomes = query.get('outcomes')?.split(',').filter(Boolean) ?? [];
  const propositionIds = query.getAll('propositionIds');
  const propositionRapporteurIds = proposition.rapporteurs.map(({ id }) => id);

  if (propositionIds.length && !propositionIds.includes(proposition.id)) return false;
  if (query.get('missingEvaluation') === 'true' && !proposition.missingEvaluation) return false;
  if (search && !matchesSearch(proposition, search)) return false;
  if (priorities.length && !matchesAny(proposition.priorities, priorities)) return false;
  if (rapporteurIds.length && !matchesAny(propositionRapporteurIds, rapporteurIds)) return false;
  if (outcomes.length && !outcomes.includes(proposition.content.outcome?.value ?? NO_VALUE)) return false;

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
    sessions[String(sessionId)] ?? { propositions: [] };

  const allMembres = [
    ...new Map(
      Object.values(sessions)
        .flatMap(({ membres = [] }) => membres)
        .map((membre) => [membre.id, membre]),
    ).values(),
  ];

  return [
    http.get('*/api/sessions/v2/:sessionId/propositions', ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      const filtered = datasetOf(params.sessionId).propositions.filter((proposition) =>
        matchesFilters(proposition, query),
      );

      const sortBy = query.get('sortBy');
      const direction = query.get('sortDesc') === 'true' ? -1 : 1;
      const valueOf = isSortable(sortBy) ? sortValues[sortBy] : sortValues.propositionNumber;
      const sorted = [...filtered].sort(
        (a, b) =>
          compare(valueOf(a), valueOf(b)) * direction ||
          compare(sortValues.propositionNumber(a), sortValues.propositionNumber(b)),
      );

      const limit = Number(query.get('limit')) || DEFAULT_PAGE_SIZE;
      const page = Number(query.get('page')) || 1;

      return HttpResponse.json<PaginatedPropositions>({
        currentPageIndex: page,
        items: sorted.slice((page - 1) * limit, page * limit),
        nextPageIndex: page * limit < sorted.length ? page + 1 : undefined,
        totalCount: sorted.length,
      });
    }),

    http.get('*/api/sessions/v2/:sessionId/propositions/status-counts', ({ params }) => {
      const { propositions } = datasetOf(params.sessionId);

      return HttpResponse.json<PropositionsStatusCountDto>({
        inProgress: propositions.filter(({ content, rapporteurs }) => rapporteurs.length && !content.outcome)
          .length,
        missingEvaluation: propositions.filter(({ missingEvaluation }) => missingEvaluation).length,
        missingEvaluationWithComment: propositions.filter(
          ({ missingEvaluation, missingEvaluationComment }) =>
            missingEvaluation && !!missingEvaluationComment,
        ).length,
        total: propositions.length,
        unaffected: propositions.filter(({ rapporteurs }) => !rapporteurs.length).length,
        withOutcome: propositions.filter(({ content }) => !!content.outcome).length,
      });
    }),

    http.get('*/api/sessions/v2/:sessionId/propositions/rapporteurs/versions/history', ({ params }) => {
      const { affectationHistory } = datasetOf(params.sessionId);

      return HttpResponse.json<DetailedAffectationHistoryDto>(
        affectationHistory ?? {
          lastPublished: null,
          pending: { openedAt: '2026-09-24T08:00:00.000Z', openedBy: null, version: 1 },
          status: 'NEVER_PUBLISHED',
        },
      );
    }),

    http.get(
      '*/api/sessions/v2/:sessionId/propositions/rapporteurs/versions/last/unaffected-count',
      ({ params }) =>
        HttpResponse.json<CountedUnaffectedPropositionsDto>({
          count: datasetOf(params.sessionId).propositions.filter(({ rapporteurs }) => !rapporteurs.length)
            .length,
        }),
    ),

    http.get('*/api/sessions/v2/:sessionId/propositions/rapporteurs/versions/last/membres', ({ params }) =>
      HttpResponse.json<ListedCurrentlyAffectedRapporteursDto>({
        items: [
          ...new Map(
            datasetOf(params.sessionId)
              .propositions.flatMap(({ rapporteurs }) => rapporteurs)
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
        propositions,
        isOrdreDuJourEligibilityUnavailable,
      } = datasetOf(params.sessionId);
      if (isOrdreDuJourEligibilityUnavailable) return HttpResponse.error();

      const ineligible: readonly OrdreDuJourIneligibleProposition[] =
        ordreDuJourIneligiblePropositions ??
        propositions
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
        // like the API, an unidentified proposition is never an item, one restituée stays one
        items: propositions.flatMap(({ content, id, rapporteurs }) =>
          unidentifiedIds.has(id) || !content.detectedMagistratId || content.numeroDeProposition === null
            ? []
            : [
                {
                  id,
                  magistrat: { name: content.nomMagistrat },
                  number: content.numeroDeProposition,
                  rapporteurs: rapporteurs.map((rapporteur) => ({ id: rapporteur.id })),
                },
              ],
        ),
      });
    }),

    http.get('*/api/docs/v1/sessions/:sessionId/readiness', ({ params }) =>
      HttpResponse.json<DocGenerationSessionReadinessDto>({
        canCreateOrdreDuJour: datasetOf(params.sessionId).propositions.length > 0,
        canCreateProcesVerbal: false,
        isReady: datasetOf(params.sessionId).propositions.length > 0,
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
