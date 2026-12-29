import type { RoleEnum } from '@/shared/enums/role.enum';

export const AUTHORIZED_ROLES = {
  ALL: ['SECRETARIAT_GENERAL', 'MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] satisfies RoleEnum[],
  /** the CSM proposes no magistrat of the parquet */
  CSM_MEMBRE: ['MEMBRE_COMMUN', 'MEMBRE_DU_SIEGE'] satisfies RoleEnum[],
  MEMBRE: ['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE'] satisfies RoleEnum[],
  NONE: [] satisfies RoleEnum[],
  SG: ['SECRETARIAT_GENERAL'] satisfies RoleEnum[],
} as Record<'ALL' | 'CSM_MEMBRE' | 'MEMBRE' | 'NONE' | 'SG', unknown[]>;
