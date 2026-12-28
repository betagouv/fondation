import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../shared/juridiction';

import { COUR_D_APPEL_HEADS } from './cour-d-appel-first-president';
import { COUR_DE_CASSATION_ID, courDeCassationPositionOf } from './cour-de-cassation-position';
import type { WatchedPosition } from './position-alert';
import { PRESIDENT_FUNCTION_ID } from './tribunal-judiciaire-president';

/** the position a table of the veille lists (as its query selects it): null for any other */
export function watchedPositionOf(lolfi: {
  juridictionTypeId: string;
  functionId: string | null;
  gradeId: string;
  juridictionId: string;
}): WatchedPosition | null {
  if (lolfi.juridictionId === COUR_DE_CASSATION_ID) return courDeCassationPositionOf(lolfi);
  const headsCourDAppel = COUR_D_APPEL_HEADS.some(
    (head) => head.juridictionTypeId === lolfi.juridictionTypeId && head.functionId === lolfi.functionId,
  );
  if (headsCourDAppel) {
    return 'COUR_D_APPEL_FIRST_PRESIDENT';
  }
  if (
    TRIBUNAL_JUDICIAIRE_TYPE_IDS.includes(lolfi.juridictionTypeId) &&
    lolfi.functionId === PRESIDENT_FUNCTION_ID
  ) {
    return 'TRIBUNAL_JUDICIAIRE_PRESIDENT';
  }
  return null;
}
