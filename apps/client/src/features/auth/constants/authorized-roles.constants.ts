import type { RoleEnum } from '@/shared/enums/role.enum';

export const AUTHORIZED_ROLES = {
  ALL: [
    'ADJOINT_SECRETAIRE_GENERAL',
    'MEMBRE_COMMUN',
    'MEMBRE_DU_PARQUET',
    'MEMBRE_DU_SIEGE',
  ] satisfies RoleEnum[],
  /** the CSM proposes no magistrat of the parquet */
  CSM_MEMBER: ['MEMBRE_COMMUN', 'MEMBRE_DU_SIEGE'] satisfies RoleEnum[],
  MEMBER: ['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] satisfies RoleEnum[],
  NONE: [] satisfies RoleEnum[],
  SG: ['ADJOINT_SECRETAIRE_GENERAL'] satisfies RoleEnum[],
} as Record<'ALL' | 'CSM_MEMBER' | 'MEMBER' | 'NONE' | 'SG', unknown[]>;
