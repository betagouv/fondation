export const COUR_D_APPEL_TYPE_ID = 'CA';

/** a tribunal supérieur d'appel stands for the cour d'appel in Saint-Pierre-et-Miquelon: a president heads it */
export const TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID = 'TSA';

export const COUR_D_APPEL_TYPE_IDS: readonly string[] = [
  COUR_D_APPEL_TYPE_ID,
  TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID,
];

/** a tribunal de première instance stands for the tribunal judiciaire in New Caledonia, Wallis-et-Futuna,
 * French Polynesia and Saint-Pierre-et-Miquelon */
export const TRIBUNAL_JUDICIAIRE_TYPE_IDS: readonly string[] = ['TJ', 'TPI'];

/** the juridictions whose head the CSM proposes: the veille des postes lists them and a specific appel targets them */
export const HEADED_BY_CSM_JURIDICTION_TYPE_IDS: readonly string[] = [
  ...COUR_D_APPEL_TYPE_IDS,
  ...TRIBUNAL_JUDICIAIRE_TYPE_IDS,
];

export function isRemovedJuridiction(dateSuppression: Date | null, now: Date): boolean {
  return dateSuppression !== null && dateSuppression <= now;
}

/** a juridiction the veille des postes lists and a specific appel may target until it is removed */
export function isOpenJuridictionHeadedByCsm(
  juridiction: { dateSuppression: Date | null; typeJur: string },
  now: Date,
): boolean {
  return (
    !isRemovedJuridiction(juridiction.dateSuppression, now) &&
    HEADED_BY_CSM_JURIDICTION_TYPE_IDS.includes(juridiction.typeJur)
  );
}
