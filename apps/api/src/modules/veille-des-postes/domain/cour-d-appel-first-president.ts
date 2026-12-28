import { COUR_D_APPEL_TYPE_ID, TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID } from '../../shared/court';

export const COUR_D_APPEL_HEADS: readonly { functionId: string; jurisdictionTypeId: string }[] = [
  { functionId: 'PP', jurisdictionTypeId: COUR_D_APPEL_TYPE_ID },
  { functionId: 'P', jurisdictionTypeId: TRIBUNAL_SUPERIEUR_D_APPEL_TYPE_ID },
];
