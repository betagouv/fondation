import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../shared/juridiction';

import { COUR_D_APPEL_HEADS } from './cour-d-appel-first-president';
import { COUR_DE_CASSATION_ID, courDeCassationFonctionOf } from './cour-de-cassation-fonction';
import type { WatchedPoste } from './poste-alert';
import { PRESIDENT_FONCTION_ID } from './tribunal-judiciaire-president';

/** the poste a table of the veille des postes lists (as its query selects it): null for any other */
export function watchedPosteOf(lolfi: {
  juridictionTypeId: string;
  fonctionId: string | null;
  gradeId: string;
  juridictionId: string;
}): WatchedPoste | null {
  if (lolfi.juridictionId === COUR_DE_CASSATION_ID) return courDeCassationFonctionOf(lolfi);
  const headsCourDAppel = COUR_D_APPEL_HEADS.some(
    (head) => head.juridictionTypeId === lolfi.juridictionTypeId && head.fonctionId === lolfi.fonctionId,
  );
  if (headsCourDAppel) {
    return 'COUR_D_APPEL_FIRST_PRESIDENT';
  }
  if (
    TRIBUNAL_JUDICIAIRE_TYPE_IDS.includes(lolfi.juridictionTypeId) &&
    lolfi.fonctionId === PRESIDENT_FONCTION_ID
  ) {
    return 'TRIBUNAL_JUDICIAIRE_PRESIDENT';
  }
  return null;
}
