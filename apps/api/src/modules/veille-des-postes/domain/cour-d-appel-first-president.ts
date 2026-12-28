import { COUR_D_APPEL_TYPE_ID, TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/juridiction';

export const COUR_D_APPEL_HEADS: readonly { functionId: string; juridictionTypeId: string }[] = [
  { functionId: 'PP', juridictionTypeId: COUR_D_APPEL_TYPE_ID },
  { functionId: 'P', juridictionTypeId: TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID },
];
