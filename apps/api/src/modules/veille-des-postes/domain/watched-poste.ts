import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../shared/juridiction';

import { COUR_DE_CASSATION_ID, courDeCassationFonctionOf } from './cour-de-cassation-fonction';
import type { WatchedPoste } from './poste-alert';
import { COUR_D_APPEL_HEADS } from './premier-president-cour-d-appel';
import { PRESIDENT_FONCTION_ID } from './president-tribunal-judiciaire';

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
    return 'PREMIER_PRESIDENT_COUR_D_APPEL';
  }
  if (
    TRIBUNAL_JUDICIAIRE_TYPE_IDS.includes(lolfi.juridictionTypeId) &&
    lolfi.fonctionId === PRESIDENT_FONCTION_ID
  ) {
    return 'PRESIDENT_TRIBUNAL_JUDICIAIRE';
  }
  return null;
}
