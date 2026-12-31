import {
  COUR_DE_CASSATION_FONCTION_PLURALS,
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';

export const COUR_DE_CASSATION_ID = 'CC  PARIS';

const PREMIER_PRESIDENT_FONCTION_ID = 'PP';

/** the premier président holds their poste alone, unlike the other magistrats of the Cour de cassation */
export const COUR_DE_CASSATION_HEAD = { fonctionId: PREMIER_PRESIDENT_FONCTION_ID, juridictionTypeId: 'CC' };

export const SERVICE_TYPES = ['EXTRAORDINARY', 'ORDINARY'] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export type RankedLolfiPostes = { fonctionIds: string[]; gradeIds: (string | null)[]; ranks: number[] };

const CONSEILLER_EN_SERVICE_EXTRAORDINAIRE = 'C SE';

// the grades follow the scale of 01/12/2025, where G1 is the first and lowest grade. LOLFI still names many
// fonctions after the former scale, where II was the second and lowest grade and I the first
const LOLFI_POSTES: Record<CourDeCassationFonction, { fonctionIds: string[]; gradeIds: string[] | null }> = {
  AUDITEUR_PREMIER_GRADE: { fonctionIds: ['ACC'], gradeIds: ['G1', 'II'] },
  AUDITEUR_SECOND_GRADE: { fonctionIds: ['ACC'], gradeIds: ['G2', 'I'] },
  CONSEILLER: { fonctionIds: ['C', CONSEILLER_EN_SERVICE_EXTRAORDINAIRE], gradeIds: null },
  CONSEILLER_REFERENDAIRE: { fonctionIds: ['CR'], gradeIds: null },
  PREMIER_PRESIDENT: { fonctionIds: [PREMIER_PRESIDENT_FONCTION_ID], gradeIds: null },
  PRESIDENT_DE_CHAMBRE: { fonctionIds: ['PC'], gradeIds: null },
};

export function courDeCassationFonctions(): { id: CourDeCassationFonction; label: string }[] {
  return COUR_DE_CASSATION_FONCTIONS.map((id) => ({ id, label: COUR_DE_CASSATION_FONCTION_PLURALS[id] }));
}

/** the LOLFI fonctions ranked by the hierarchy, as parallel lists for SQL */
export function rankedLolfiPostes(): RankedLolfiPostes {
  const rows = COUR_DE_CASSATION_FONCTIONS.flatMap((fonction, rank) =>
    LOLFI_POSTES[fonction].fonctionIds.flatMap((fonctionId) =>
      (LOLFI_POSTES[fonction].gradeIds ?? [null]).map((gradeId) => ({ fonctionId, gradeId, rank })),
    ),
  );

  return {
    fonctionIds: rows.map((row) => row.fonctionId),
    gradeIds: rows.map((row) => row.gradeId),
    ranks: rows.map((row) => row.rank),
  };
}

export function courDeCassationFonctionOf(lolfi: {
  fonctionId: string | null;
  gradeId: string;
}): CourDeCassationFonction | null {
  return (
    COUR_DE_CASSATION_FONCTIONS.find((fonction) => {
      const { fonctionIds, gradeIds } = LOLFI_POSTES[fonction];
      return (
        lolfi.fonctionId !== null &&
        fonctionIds.includes(lolfi.fonctionId) &&
        (gradeIds === null || gradeIds.includes(lolfi.gradeId))
      );
    }) ?? null
  );
}

export function courDeCassationFonctionOfRank(rank: number): CourDeCassationFonction {
  return COUR_DE_CASSATION_FONCTIONS[rank]!;
}

const SERVICE_LABELS: Record<ServiceType, string> = {
  EXTRAORDINARY: 'Service extraordinaire',
  ORDINARY: 'Service ordinaire',
};

export function serviceTypeOf(fonctionId: string | null): { id: ServiceType; label: string } {
  const id = fonctionId === CONSEILLER_EN_SERVICE_EXTRAORDINAIRE ? 'EXTRAORDINARY' : 'ORDINARY';
  return { id, label: SERVICE_LABELS[id] };
}
