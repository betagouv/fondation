import { JUDICIAL_COURT_TYPE_IDS } from '../../shared/court';

import { COURT_OF_APPEAL_HEADS } from './court-of-appeal-first-president';
import {
  COURT_OF_CASSATION_HEAD,
  COURT_OF_CASSATION_ID,
  courtOfCassationPositionOf,
} from './court-of-cassation-position';
import { PRESIDENT_FUNCTION_ID } from './judicial-court-president';
import type { WatchedPosition } from './position-alert';

/** the function that heads a court of the veille, by type of court */
export const COURT_HEADS: readonly {
  functionId: string;
  jurisdictionTypeId: string;
  watched: WatchedPosition;
}[] = [
  { ...COURT_OF_CASSATION_HEAD, watched: 'FIRST_PRESIDENT' },
  ...COURT_OF_APPEAL_HEADS.map((head) => ({ ...head, watched: 'COURT_OF_APPEAL_FIRST_PRESIDENT' as const })),
  ...JUDICIAL_COURT_TYPE_IDS.map((jurisdictionTypeId) => ({
    functionId: PRESIDENT_FUNCTION_ID,
    jurisdictionTypeId,
    watched: 'JUDICIAL_COURT_PRESIDENT' as const,
  })),
];

/** the position a table of the veille lists (as its query selects it): null for any other */
export function watchedPositionOf(lolfi: {
  courtTypeId: string;
  functionId: string | null;
  gradeId: string;
  jurisdictionId: string;
}): WatchedPosition | null {
  if (lolfi.jurisdictionId === COURT_OF_CASSATION_ID) return courtOfCassationPositionOf(lolfi);

  const head = COURT_HEADS.find(
    ({ functionId, jurisdictionTypeId }) =>
      jurisdictionTypeId === lolfi.courtTypeId && functionId === lolfi.functionId,
  );
  return head?.watched ?? null;
}
