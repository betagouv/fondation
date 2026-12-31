/** from the highest to the lowest */
export const COUR_DE_CASSATION_FONCTIONS = [
  'PREMIER_PRESIDENT',
  'PRESIDENT_DE_CHAMBRE',
  'CONSEILLER',
  'CONSEILLER_REFERENDAIRE',
  'AUDITEUR_SECOND_GRADE',
  'AUDITEUR_PREMIER_GRADE',
] as const;
export type CourDeCassationFonction = (typeof COUR_DE_CASSATION_FONCTIONS)[number];

/** the magistrats of a fonction as the tabs of the veille des postes name them: the premier président is alone */
export const COUR_DE_CASSATION_FONCTION_PLURALS: Record<CourDeCassationFonction, string> = {
  AUDITEUR_PREMIER_GRADE: 'Auditeurs 1er grade',
  AUDITEUR_SECOND_GRADE: 'Auditeurs 2e grade',
  CONSEILLER: 'Conseillers',
  CONSEILLER_REFERENDAIRE: 'Conseillers référendaires',
  PREMIER_PRESIDENT: 'Premier président',
  PRESIDENT_DE_CHAMBRE: 'Présidents de chambre',
};

/** the masculine title also names the fonction */
export const COUR_DE_CASSATION_FONCTION_TITLES: Record<
  CourDeCassationFonction,
  { man: string; woman: string }
> = {
  AUDITEUR_PREMIER_GRADE: { man: 'Auditeur 1er grade', woman: 'Auditrice 1er grade' },
  AUDITEUR_SECOND_GRADE: { man: 'Auditeur 2e grade', woman: 'Auditrice 2e grade' },
  CONSEILLER: { man: 'Conseiller', woman: 'Conseillère' },
  CONSEILLER_REFERENDAIRE: { man: 'Conseiller référendaire', woman: 'Conseillère référendaire' },
  PREMIER_PRESIDENT: { man: 'Premier président', woman: 'Première présidente' },
  PRESIDENT_DE_CHAMBRE: { man: 'Président de chambre', woman: 'Présidente de chambre' },
};
