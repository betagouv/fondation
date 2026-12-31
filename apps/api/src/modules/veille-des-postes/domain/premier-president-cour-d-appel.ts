import { COUR_D_APPEL_TYPE_ID, TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/juridiction';

export const COUR_D_APPEL_HEADS: readonly { fonctionId: string; juridictionTypeId: string }[] = [
  { fonctionId: 'PP', juridictionTypeId: COUR_D_APPEL_TYPE_ID },
  { fonctionId: 'P', juridictionTypeId: TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID },
];
