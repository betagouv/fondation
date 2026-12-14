/** the chambers of the Cour de cassation in their protocol order */
export const COURT_OF_CASSATION_CHAMBERS = [
  'FIRST_CIVIL',
  'SECOND_CIVIL',
  'THIRD_CIVIL',
  'COMMERCIAL',
  'SOCIAL',
  'CRIMINAL',
] as const;
export type CourtOfCassationChamber = (typeof COURT_OF_CASSATION_CHAMBERS)[number];

const LABELS: Record<CourtOfCassationChamber, string> = {
  COMMERCIAL: 'Chambre commerciale, financière et économique',
  CRIMINAL: 'Chambre criminelle',
  FIRST_CIVIL: 'Première chambre civile',
  SECOND_CIVIL: 'Deuxième chambre civile',
  SOCIAL: 'Chambre sociale',
  THIRD_CIVIL: 'Troisième chambre civile',
};

export function courtOfCassationChamberOf(id: CourtOfCassationChamber) {
  return { id, label: LABELS[id] };
}
