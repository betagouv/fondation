import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../shared/court';

import { COUR_D_APPEL_HEADS } from './cour-d-appel-first-president';
import { COUR_DE_CASSATION_ID, courDeCassationPositionOf } from './cour-de-cassation-position';
import type { WatchedPosition } from './position-alert';
import { PRESIDENT_FUNCTION_ID } from './tribunal-judiciaire-president';

/** the position a table of the veille lists (as its query selects it): null for any other */
export function watchedPositionOf(lolfi: {
  courtTypeId: string;
  functionId: string | null;
  gradeId: string;
  jurisdictionId: string;
}): WatchedPosition | null {
  if (lolfi.jurisdictionId === COUR_DE_CASSATION_ID) return courDeCassationPositionOf(lolfi);
  const headsCourDAppel = COUR_D_APPEL_HEADS.some(
    (head) => head.jurisdictionTypeId === lolfi.courtTypeId && head.functionId === lolfi.functionId,
  );
  if (headsCourDAppel) {
    return 'COUR_D_APPEL_FIRST_PRESIDENT';
  }
  if (
    TRIBUNAL_JUDICIAIRE_TYPE_IDS.includes(lolfi.courtTypeId) &&
    lolfi.functionId === PRESIDENT_FUNCTION_ID
  ) {
    return 'TRIBUNAL_JUDICIAIRE_PRESIDENT';
  }
  return null;
}
