/** the fonctions of the Cour de cassation from the highest to the lowest */
export const COUR_DE_CASSATION_FONCTIONS = [
  'FIRST_PRESIDENT',
  'CHAMBER_PRESIDENT',
  'COUNSELLOR',
  'REFERENDARY_COUNSELLOR',
  'AUDITOR_SECOND_GRADE',
  'AUDITOR_FIRST_GRADE',
] as const;
export type CourDeCassationFonction = (typeof COUR_DE_CASSATION_FONCTIONS)[number];

/** the holders of a fonction as the tabs of the veille des postes name them: the first president is alone */
export const COUR_DE_CASSATION_FONCTION_HOLDERS: Record<CourDeCassationFonction, string> = {
  AUDITOR_FIRST_GRADE: 'Auditeurs 1er grade',
  AUDITOR_SECOND_GRADE: 'Auditeurs 2e grade',
  CHAMBER_PRESIDENT: 'Présidents de chambre',
  COUNSELLOR: 'Conseillers',
  FIRST_PRESIDENT: 'Premier président',
  REFERENDARY_COUNSELLOR: 'Conseillers référendaires',
};

/** the title of a holder of each fonction: the masculine one also names the fonction */
export const COUR_DE_CASSATION_FONCTION_TITLES: Record<
  CourDeCassationFonction,
  { man: string; woman: string }
> = {
  AUDITOR_FIRST_GRADE: { man: 'Auditeur 1er grade', woman: 'Auditrice 1er grade' },
  AUDITOR_SECOND_GRADE: { man: 'Auditeur 2e grade', woman: 'Auditrice 2e grade' },
  CHAMBER_PRESIDENT: { man: 'Président de chambre', woman: 'Présidente de chambre' },
  COUNSELLOR: { man: 'Conseiller', woman: 'Conseillère' },
  FIRST_PRESIDENT: { man: 'Premier président', woman: 'Première présidente' },
  REFERENDARY_COUNSELLOR: { man: 'Conseiller référendaire', woman: 'Conseillère référendaire' },
};
