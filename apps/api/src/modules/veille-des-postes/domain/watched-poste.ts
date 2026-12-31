import { TRIBUNAL_JUDICIAIRE_TYPE_IDS } from '../../shared/juridiction';

import {
  COUR_DE_CASSATION_HEAD,
  COUR_DE_CASSATION_ID,
  courDeCassationFonctionOf,
} from './cour-de-cassation-fonction';
import type { WatchedPoste } from './poste-alert';
import { COUR_D_APPEL_HEADS } from './premier-president-cour-d-appel';
import { PRESIDENT_FONCTION_ID } from './president-tribunal-judiciaire';

/** the fonction that heads a juridiction of the veille des postes, by type of juridiction */
export const JURIDICTION_HEADS: readonly {
  fonctionId: string;
  juridictionTypeId: string;
  watched: WatchedPoste;
}[] = [
  { ...COUR_DE_CASSATION_HEAD, watched: 'PREMIER_PRESIDENT' },
  ...COUR_D_APPEL_HEADS.map((head) => ({ ...head, watched: 'PREMIER_PRESIDENT_COUR_D_APPEL' as const })),
  ...TRIBUNAL_JUDICIAIRE_TYPE_IDS.map((juridictionTypeId) => ({
    fonctionId: PRESIDENT_FONCTION_ID,
    juridictionTypeId,
    watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE' as const,
  })),
];

/** the poste a table of the veille des postes lists (as its query selects it): null for any other */
export function watchedPosteOf(lolfi: {
  juridictionTypeId: string;
  fonctionId: string | null;
  gradeId: string;
  juridictionId: string;
}): WatchedPoste | null {
  if (lolfi.juridictionId === COUR_DE_CASSATION_ID) return courDeCassationFonctionOf(lolfi);

  const head = JURIDICTION_HEADS.find(
    ({ fonctionId, juridictionTypeId }) =>
      juridictionTypeId === lolfi.juridictionTypeId && fonctionId === lolfi.fonctionId,
  );
  return head?.watched ?? null;
}
