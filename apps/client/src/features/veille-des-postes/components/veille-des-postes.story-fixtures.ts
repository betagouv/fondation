import { http, HttpResponse } from 'msw';

import type { FoundPositionCommentDto, FoundPositionVacancyDto } from '@api/types';
import type {
  AlertDeadline,
  CommentPreview,
  HolderAlert,
  HolderStatus,
  PositionAlert,
  PositionStatus,
  PositionVacancy,
  VacancyReason,
} from '@queries/veille-des-postes.queries';

type StoryRow = {
  alerts: HolderAlert[];
  status: HolderStatus;
};

const STATUSES = [
  { id: 'OCCUPIED', label: 'Occupé' },
  { id: 'MAY_BECOME_VACANT', label: 'Susceptible de devenir vacant' },
  { id: 'VACANT', label: 'Vacant' },
] as const satisfies readonly { id: PositionStatus; label: string }[];
const ALERTS = [
  { id: 'RETIREMENT', label: 'Départ en retraite prévisionnel' },
  { id: 'SEVEN_YEARS_ON_POSITION', label: 'Mouvement obligatoire après 7 ans' },
  { id: 'PROPOSED_IN_SESSION', label: 'Magistrat proposé sur une session en cours' },
] as const satisfies readonly { id: PositionAlert; label: string }[];
const DEADLINES = [
  { id: 'WITHIN_SIX_MONTHS', label: '6 prochains mois' },
  { id: 'WITHIN_TWELVE_MONTHS', label: '12 prochains mois' },
] as const satisfies readonly { id: AlertDeadline; label: string }[];

const RETIREMENT: HolderAlert = {
  id: 'RETIREMENT',
  label: 'Départ en retraite prévisionnel à 67 ans à partir du 01/03/2027',
  shortLabel: 'Retraite le 01/03/2027',
};
const LATER_RETIREMENT: HolderAlert = {
  id: 'RETIREMENT',
  label: 'Départ en retraite prévisionnel à 67 ans à partir du 01/09/2027',
  shortLabel: 'Retraite le 01/09/2027',
};
const PAST_RETIREMENT: HolderAlert = {
  id: 'RETIREMENT',
  label: 'Âge limite de départ en retraite de 67 ans atteint le 07/10/2024',
  shortLabel: 'Âge limite atteint le 07/10/2024',
};
/** the date of the vacancy declared for this retirement */
const REACHED_RETIREMENT: HolderAlert = {
  id: 'RETIREMENT',
  label: 'Âge limite de départ en retraite de 67 ans atteint le 05/01/2026',
  shortLabel: 'Âge limite atteint le 05/01/2026',
};
const SEVEN_YEARS: HolderAlert = {
  id: 'SEVEN_YEARS_ON_POSITION',
  label: 'En poste depuis plus de 7 ans à partir du 01/02/2027',
  shortLabel: '7 ans en poste le 01/02/2027',
};
const PROPOSAL: HolderAlert = {
  id: 'PROPOSED_IN_SESSION',
  label:
    'Proposé sur le poste "Premier président CA  LYON" de la session "Transparence de décembre" du 10/12/2026',
  shortLabel: 'Proposé en session du 10/12/2026',
};
const DEADLINES_OF = new Map<HolderAlert, AlertDeadline>([
  [LATER_RETIREMENT, 'WITHIN_TWELVE_MONTHS'],
  [PAST_RETIREMENT, 'WITHIN_SIX_MONTHS'],
  [PROPOSAL, 'WITHIN_SIX_MONTHS'],
  [REACHED_RETIREMENT, 'WITHIN_SIX_MONTHS'],
  [RETIREMENT, 'WITHIN_SIX_MONTHS'],
  [SEVEN_YEARS, 'WITHIN_SIX_MONTHS'],
]);
const SAMPLES: HolderAlert[][] = [
  [],
  [],
  [RETIREMENT],
  [PAST_RETIREMENT],
  [LATER_RETIREMENT],
  [],
  [SEVEN_YEARS],
  [PROPOSAL, RETIREMENT],
];

type StoryVacancy = Pick<PositionVacancy, 'reasonDetail' | 'startDate'> & { reason: VacancyReason };

const REASONS: FoundPositionVacancyDto['reasons'] = [
  { detailRequired: false, id: 'DISCHARGE', label: 'Décharge' },
  { detailRequired: false, id: 'DEATH', label: 'Décès' },
  { detailRequired: false, id: 'DISCIPLINARY_DISMISSAL', label: 'Révocation disciplinaire' },
  { detailRequired: false, id: 'RETIREMENT', label: 'Retraite' },
  { detailRequired: false, id: 'STRIKING_OFF', label: 'Radiation' },
  { detailRequired: false, id: 'TRANSPARENCE_GDS_NOMINATION', label: 'Nomination transparence GDS' },
  { detailRequired: false, id: 'TRANSFER', label: 'Mutation' },
  { detailRequired: true, id: 'OTHER', label: 'Autre' },
];

/** the vacancies the stories start with: the side panel finds them by the status of their row */
const DECLARED_RETIREMENT = {
  attachmentCount: 2,
  status: {
    ...STATUSES[2],
    detail: 'Depuis le 05/01/2026',
    hint: null,
    reason: reasonOf('RETIREMENT'),
  },
  vacancy: { reason: 'RETIREMENT', reasonDetail: null, startDate: { day: 5, month: 1, year: 2026 } },
} satisfies { attachmentCount: number; status: HolderStatus; vacancy: StoryVacancy };
const DECLARED_NOMINATION = {
  attachmentCount: 0,
  status: {
    ...STATUSES[1],
    detail: 'À compter du 01/03/2027',
    hint: null,
    reason: reasonOf('TRANSPARENCE_GDS_NOMINATION'),
  },
  vacancy: {
    reason: 'TRANSPARENCE_GDS_NOMINATION',
    reasonDetail: null,
    startDate: { day: 1, month: 3, year: 2027 },
  },
} satisfies { attachmentCount: number; status: HolderStatus; vacancy: StoryVacancy };
const DECLARED_DETACHMENT = {
  attachmentCount: 1,
  status: {
    ...STATUSES[1],
    detail: 'À compter du 01/03/2027',
    hint: 'Détachement au ministère de la Justice',
    reason: { id: 'OTHER', label: 'Autre motif' },
  },
  vacancy: {
    reason: 'OTHER',
    reasonDetail: 'Détachement au ministère de la Justice',
    startDate: { day: 1, month: 3, year: 2027 },
  },
} satisfies { attachmentCount: number; status: HolderStatus; vacancy: StoryVacancy };
const DECLARED_BEFORE_DEPARTURE = {
  attachmentCount: 1,
  status: {
    ...STATUSES[2],
    detail: 'Depuis le 01/09/2026',
    hint: null,
    reason: reasonOf('TRANSFER'),
  },
  vacancy: { reason: 'TRANSFER', reasonDetail: null, startDate: { day: 1, month: 9, year: 2026 } },
} satisfies { attachmentCount: number; status: HolderStatus; vacancy: StoryVacancy };

/** a magistrat LOLFI no longer places at the head of their court: known only by the vacancy declared before */
export const STORY_FORMER_HOLDER: StoryRow = { alerts: [], status: DECLARED_BEFORE_DEPARTURE.status };

const LONG_COMMENT = Array.from(
  { length: 6 },
  (_, index) =>
    `${index + 1}. Entretien avec le secrétariat général : souhaite rester sur son poste jusqu'à la fin de la réorganisation de la chambre puis rejoindre une juridiction du sud de la France, où réside sa famille.`,
).join('\n');

/** now and then a comment and once in a while one too long for its bubble */
export function storyCommentPreviewOf(index: number): CommentPreview | null {
  if (index % 10 === 3) return { isCut: true, text: `${LONG_COMMENT.slice(0, 300)}…` };
  return index % 5 === 1 ? { isCut: false, text: 'Souhaite partir en 2027' } : null;
}

export function storyHolderOf(
  index: number,
  options: { held: boolean; movesAfterSevenYears: boolean },
): StoryRow {
  if (!options.held)
    return {
      alerts: [],
      status: { ...STATUSES[2], detail: null, hint: null, reason: null },
    };

  const alerts = SAMPLES[index % SAMPLES.length]!.filter(
    ({ id }) => options.movesAfterSevenYears || id !== 'SEVEN_YEARS_ON_POSITION',
  );
  // now and then a vacancy declared by an agent with the alerts that go with it
  if (index % 9 === 1) return { alerts: [PROPOSAL], status: DECLARED_NOMINATION.status };
  if (index % 9 === 4) return { alerts: [REACHED_RETIREMENT], status: DECLARED_RETIREMENT.status };
  if (index % 9 === 7) return { alerts: [], status: DECLARED_DETACHMENT.status };
  return {
    alerts,
    status: { ...(alerts.length > 0 ? STATUSES[1] : STATUSES[0]), detail: null, hint: null, reason: null },
  };
}

export function storyCountOf<Row>(rows: Row[], valuesOf: (row: Row) => string[], id: string): number {
  return rows.filter((row) => valuesOf(row).includes(id)).length;
}

/** fixed counts over every row: the stories show the table, the API filters and counts */
export function storyCounts<Row extends StoryRow>(rows: Row[]) {
  return {
    alerts: ALERTS.map((alert) => ({
      ...alert,
      count: storyCountOf(rows, (row) => row.alerts.map(({ id }) => id), alert.id),
    })),
    deadlines: DEADLINES.map((deadline) => ({
      ...deadline,
      count: storyCountOf(rows, (row) => row.alerts.flatMap(deadlinesOf), deadline.id),
    })),
    statuses: STATUSES.map((status) => ({
      ...status,
      count: storyCountOf(rows, (row) => [row.status.id], status.id),
    })),
  };
}

function deadlinesOf(alert: HolderAlert): AlertDeadline[] {
  return DEADLINES_OF.get(alert) === 'WITHIN_SIX_MONTHS'
    ? DEADLINES.map(({ id }) => id)
    : ['WITHIN_TWELVE_MONTHS'];
}

/** the three tables without their rows for the card that only adds up their statuses */
export function storyStatusCountsHandlers(): ReturnType<typeof http.get>[] {
  return [
    { counts: [21, 12, 3], path: 'cours-d-appel' },
    { counts: [118, 45, 5], path: 'tribunaux-judiciaires' },
    { counts: [150, 60, 1], path: 'cour-de-cassation' },
  ].map(({ counts, path }) =>
    http.get(`*/api/veille-des-postes/v1/${path}`, () =>
      HttpResponse.json({
        ...storyCounts([]),
        items: [],
        nextPageIndex: null,
        positions: [],
        ressorts: [],
        statuses: STATUSES.map((status, index) => ({ ...status, count: counts[index]! })),
        totalCount: counts.reduce((total, count) => total + count),
      }),
    ),
  );
}

const COURT_COMMENT_PATH = '*/api/veille-des-postes/v1/juridictions/:courtId/commentaire';
const HOLDER_COMMENT_PATH =
  '*/api/veille-des-postes/v1/titulaires/:magistratId/postes/:positionId/commentaire';
const VACANCY_PATH = '*/api/veille-des-postes/v1/titulaires/:magistratId/postes/:positionId/vacance';
const ATTACHMENT_PATH = `${VACANCY_PATH}/pieces-jointes/:fileId`;

function reasonOf(id: VacancyReason): PositionVacancy['reason'] {
  const { label } = REASONS.find((reason) => reason.id === id)!;
  return { id, label };
}

function holderKeyOf(params: Record<string, unknown>): string {
  return `${String(params.magistratId)} ${String(params.positionId)}`;
}

/** a member gets the reason of a vacancy without its detail */
export function storyStatusFor(status: HolderStatus, reader: { asSecretariat: boolean }): HolderStatus {
  return reader.asSecretariat ? status : { ...status, hint: null };
}

/**
 * the side panel of the positions of a story as the API would answer it: the declared vacancies are kept
 * while the story runs and the tables keep their rows as they were
 */
export function positionVacancyHandlers(
  rows: readonly (StoryRow & {
    commentPreview?: CommentPreview | null;
    court?: { id: string };
    magistrat: { commentPreview?: CommentPreview | null; id: string; positionId: number } | null;
  })[],
  /** the API gives a member neither the authors nor the dates of the changes nor the vacancy beyond its status */
  options = { asSecretariat: true },
): ReturnType<typeof http.get>[] {
  const writer = { id: 'story-user', name: 'Jess TEST' };
  const written = (comment: string, at = '2026-11-10T09:30:00.000Z') => ({
    comment,
    lastChange: options.asSecretariat ? { at, by: writer } : null,
  });
  const fullTextOf = (preview: CommentPreview) => (preview.isCut ? LONG_COMMENT : preview.text);
  const comments = new Map<string, Pick<FoundPositionCommentDto, 'comment' | 'lastChange'>>(
    rows.flatMap(({ commentPreview, court, magistrat }) => [
      ...(court && commentPreview
        ? [[`court ${court.id}`, written(fullTextOf(commentPreview))] as const]
        : []),
      ...(magistrat?.commentPreview
        ? [
            [
              `holder ${holderKeyOf({ magistratId: magistrat.id, positionId: magistrat.positionId })}`,
              written(fullTextOf(magistrat.commentPreview)),
            ] as const,
          ]
        : []),
    ]),
  );
  const vacancies = new Map<string, PositionVacancy>(
    rows.flatMap((row) => {
      const declared = [
        DECLARED_BEFORE_DEPARTURE,
        DECLARED_DETACHMENT,
        DECLARED_NOMINATION,
        DECLARED_RETIREMENT,
      ].find(({ status }) => status === row.status);
      if (!row.magistrat || !declared) return [];
      const vacancy: PositionVacancy = {
        ...declared.vacancy,
        attachments: Array.from({ length: declared.attachmentCount }, (_, index) => ({
          addedAt: '2026-11-10T09:30:00.000Z',
          addedBy: writer,
          id: `${row.magistrat!.id}-${index}`,
          name: index === 0 ? 'arrete.pdf' : 'courrier.pdf',
          size: 248_900,
        })),
        reason: reasonOf(declared.vacancy.reason),
        updatedAt: '2026-11-10T09:30:00.000Z',
        updatedBy: writer,
      };
      const { id: magistratId, positionId } = row.magistrat;
      return [[holderKeyOf({ magistratId, positionId }), vacancy] as const];
    }),
  );
  const found = (key: string): FoundPositionVacancyDto => {
    const row = rows.find(
      ({ magistrat }) =>
        magistrat && holderKeyOf({ magistratId: magistrat.id, positionId: magistrat.positionId }) === key,
    );
    return {
      alerts: row?.alerts ?? [],
      detailMaxLength: 300,
      reasons: REASONS,
      startDateRange: { max: '2100-12-31', min: '2000-01-01' },
      // the status of the row as it was: the API computes it, the stories do not copy its rule
      status: row
        ? storyStatusFor(row.status, options)
        : { ...STATUSES[0], detail: null, hint: null, reason: null },
      vacancy: options.asSecretariat ? (vacancies.get(key) ?? null) : null,
      withdrawalEffect:
        row?.status === DECLARED_BEFORE_DEPARTURE.status
          ? row.court
            ? 'COURT_VACATED'
            : 'HOLDER_REMOVED'
          : 'STATUS_RECOMPUTED',
    };
  };

  return [
    ...[
      {
        key: (params: Record<string, unknown>) => `court ${String(params.courtId)}`,
        path: COURT_COMMENT_PATH,
      },
      {
        key: (params: Record<string, unknown>) => `holder ${holderKeyOf(params)}`,
        path: HOLDER_COMMENT_PATH,
      },
    ].flatMap(({ key, path }) => [
      http.get(path, ({ params }) =>
        HttpResponse.json({
          ...(comments.get(key(params)) ?? { comment: null, lastChange: null }),
          maxLength: 50_000,
        } satisfies FoundPositionCommentDto),
      ),
      // kept as sent: the API trims and erases. The stories do not copy its rule
      http.put(path, async ({ params, request }) => {
        const { comment } = (await request.json()) as { comment: string };
        comments.set(key(params), written(comment, new Date().toISOString()));

        return new HttpResponse(null, { status: 204 });
      }),
    ]),
    http.get(VACANCY_PATH, ({ params }) => HttpResponse.json(found(holderKeyOf(params)))),
    http.put(VACANCY_PATH, async ({ params, request }) => {
      const body = await request.formData();
      const form = JSON.parse(await (body.get('form') as Blob).text()) as {
        reason: VacancyReason;
        reasonDetail?: string | null;
        startDate: string;
      };
      const [year, month, day] = form.startDate.split('-').map(Number);
      const key = holderKeyOf(params);
      const added = body.getAll('files').map((file) => ({
        addedAt: new Date().toISOString(),
        addedBy: writer,
        id: crypto.randomUUID(),
        name: (file as File).name,
        size: (file as File).size,
      }));
      vacancies.set(key, {
        attachments: [...added, ...(vacancies.get(key)?.attachments ?? [])],
        reason: reasonOf(form.reason),
        reasonDetail: REASONS.find(({ id }) => id === form.reason)!.detailRequired
          ? (form.reasonDetail ?? null)
          : null,
        startDate: { day: day!, month: month!, year: year! },
        updatedAt: new Date().toISOString(),
        updatedBy: writer,
      });
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(VACANCY_PATH, ({ params }) => {
      vacancies.delete(holderKeyOf(params));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(ATTACHMENT_PATH, ({ params }) =>
      HttpResponse.json({ id: String(params.fileId), name: 'justificatif.pdf', url: 'about:blank' }),
    ),
    http.patch(ATTACHMENT_PATH, async ({ params, request }) => {
      const { name } = (await request.json()) as { name: string };
      const vacancy = vacancies.get(holderKeyOf(params));
      if (vacancy) {
        vacancy.attachments = vacancy.attachments.map((attachment) =>
          attachment.id === params.fileId
            ? { ...attachment, name: `${name}.${attachment.name.split('.').at(-1)}` }
            : attachment,
        );
      }
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(ATTACHMENT_PATH, ({ params }) => {
      const vacancy = vacancies.get(holderKeyOf(params));
      if (vacancy) vacancy.attachments = vacancy.attachments.filter(({ id }) => id !== params.fileId);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
