import { assertNever } from '../../utils/assert-never';

import { FormationEnum } from './formation.enum';

// oxlint-disable-next-line sort-keys -- the user registration CLI offers the roles in this order
export const RoleEnum = {
  MEMBRE_DU_SIEGE: 'MEMBRE_DU_SIEGE',
  MEMBRE_DU_PARQUET: 'MEMBRE_DU_PARQUET',
  MEMBRE_COMMUN: 'MEMBRE_COMMUN',
  SECRETARIAT_GENERAL: 'SECRETARIAT_GENERAL',
} as const;
export type RoleEnum = (typeof RoleEnum)[keyof typeof RoleEnum];

export const MEMBER_ROLES = [
  'MEMBRE_COMMUN',
  'MEMBRE_DU_PARQUET',
  'MEMBRE_DU_SIEGE',
] as const satisfies RoleEnum[];

/** the CSM proposes no magistrat of the parquet: its members read nothing of this pouvoir de proposition */
export const CSM_READER_ROLES = [
  'SECRETARIAT_GENERAL',
  'MEMBRE_COMMUN',
  'MEMBRE_DU_SIEGE',
] as const satisfies RoleEnum[];

export function isSecretariat(role: RoleEnum): boolean {
  return role === 'SECRETARIAT_GENERAL';
}

/** @return undefined means no restriction on the formation */
export function roleToFormation(role: RoleEnum): FormationEnum | undefined {
  switch (role) {
    case 'MEMBRE_COMMUN':
    case 'SECRETARIAT_GENERAL':
      return undefined;
    case 'MEMBRE_DU_PARQUET':
      return 'PARQUET';
    case 'MEMBRE_DU_SIEGE':
      return 'SIEGE';
    default:
      return assertNever(role);
  }
}
