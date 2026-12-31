/** in their protocol order */
export const COUR_DE_CASSATION_CHAMBRES = [
  'PREMIERE_CIVILE',
  'DEUXIEME_CIVILE',
  'TROISIEME_CIVILE',
  'COMMERCIALE',
  'SOCIALE',
  'CRIMINELLE',
] as const;
export type CourDeCassationChambre = (typeof COUR_DE_CASSATION_CHAMBRES)[number];

const LABELS: Record<CourDeCassationChambre, string> = {
  COMMERCIALE: 'Chambre commerciale, financière et économique',
  CRIMINELLE: 'Chambre criminelle',
  DEUXIEME_CIVILE: 'Deuxième chambre civile',
  PREMIERE_CIVILE: 'Première chambre civile',
  SOCIALE: 'Chambre sociale',
  TROISIEME_CIVILE: 'Troisième chambre civile',
};

export function courDeCassationChambreOf(id: CourDeCassationChambre) {
  return { id, label: LABELS[id] };
}
