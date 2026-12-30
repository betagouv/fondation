import {
  COUR_DE_CASSATION_POSITION_HOLDERS,
  COUR_DE_CASSATION_POSITIONS,
  type CourDeCassationPosition,
} from '../../shared/cour-de-cassation-position.enum';

export const COUR_DE_CASSATION_ID = 'CC  PARIS';

export const HOLDER_SERVICES = ['EXTRAORDINARY', 'ORDINARY'] as const;
export type HolderService = (typeof HOLDER_SERVICES)[number];

export type RankedLolfiPostes = { fonctionIds: string[]; gradeIds: (string | null)[]; ranks: number[] };

const EXTRAORDINARY_SERVICE_COUNSELLOR = 'C SE';

// the grades follow the scale of 01/12/2025, where G1 is the first and lowest grade. LOLFI still names many
// positions after the former scale, where II was the second and lowest grade and I the first
const LOLFI_POSTES: Record<CourDeCassationPosition, { fonctionIds: string[]; gradeIds: string[] | null }> = {
  AUDITOR_FIRST_GRADE: { fonctionIds: ['ACC'], gradeIds: ['G1', 'II'] },
  AUDITOR_SECOND_GRADE: { fonctionIds: ['ACC'], gradeIds: ['G2', 'I'] },
  CHAMBER_PRESIDENT: { fonctionIds: ['PC'], gradeIds: null },
  COUNSELLOR: { fonctionIds: ['C', EXTRAORDINARY_SERVICE_COUNSELLOR], gradeIds: null },
  FIRST_PRESIDENT: { fonctionIds: ['PP'], gradeIds: null },
  REFERENDARY_COUNSELLOR: { fonctionIds: ['CR'], gradeIds: null },
};

export function courDeCassationPositions(): { id: CourDeCassationPosition; label: string }[] {
  return COUR_DE_CASSATION_POSITIONS.map((id) => ({ id, label: COUR_DE_CASSATION_POSITION_HOLDERS[id] }));
}

/** the LOLFI positions ranked by the hierarchy, as parallel lists for SQL */
export function rankedLolfiPostes(): RankedLolfiPostes {
  const rows = COUR_DE_CASSATION_POSITIONS.flatMap((position, rank) =>
    LOLFI_POSTES[position].fonctionIds.flatMap((fonctionId) =>
      (LOLFI_POSTES[position].gradeIds ?? [null]).map((gradeId) => ({ fonctionId, gradeId, rank })),
    ),
  );

  return {
    fonctionIds: rows.map((row) => row.fonctionId),
    gradeIds: rows.map((row) => row.gradeId),
    ranks: rows.map((row) => row.rank),
  };
}

export function courDeCassationPositionOf(lolfi: {
  fonctionId: string | null;
  gradeId: string;
}): CourDeCassationPosition | null {
  return (
    COUR_DE_CASSATION_POSITIONS.find((position) => {
      const { fonctionIds, gradeIds } = LOLFI_POSTES[position];
      return (
        lolfi.fonctionId !== null &&
        fonctionIds.includes(lolfi.fonctionId) &&
        (gradeIds === null || gradeIds.includes(lolfi.gradeId))
      );
    }) ?? null
  );
}

export function courDeCassationPositionOfRank(rank: number): CourDeCassationPosition {
  return COUR_DE_CASSATION_POSITIONS[rank]!;
}

const SERVICE_LABELS: Record<HolderService, string> = {
  EXTRAORDINARY: 'Service extraordinaire',
  ORDINARY: 'Service ordinaire',
};

export function holderServiceOf(fonctionId: string | null): { id: HolderService; label: string } {
  const id = fonctionId === EXTRAORDINARY_SERVICE_COUNSELLOR ? 'EXTRAORDINARY' : 'ORDINARY';
  return { id, label: SERVICE_LABELS[id] };
}
