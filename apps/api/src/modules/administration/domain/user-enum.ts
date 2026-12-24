import { assertNever } from '../../../utils/assert-never';
import type { AdminUserRoleEnum } from '../../shared/admin-user-role.enum';
import type { RoleEnum } from '../../shared/role.enum';
import type { UserFonctionAuCsmEnum } from '../../shared/user-fonction-au-csm.enum';

export function adminUserRoleEnumToFonctionAuCsm(role: AdminUserRoleEnum): UserFonctionAuCsmEnum | null {
  switch (role) {
    case 'MEMBRE_COMMUN':
    case 'MEMBRE_PARQUET':
    case 'MEMBRE_SIEGE':
      return null;

    default:
      return role;
  }
}

export function adminUserRoleEnumToIdentityRoles(role: AdminUserRoleEnum): RoleEnum[] {
  switch (role) {
    case 'PRESIDENT_SUPPLEANT_PARQUET':
    case 'PRESIDENT_PARQUET':
      return ['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET'];

    case 'PRESIDENT_SUPPLEANT_SIEGE':
    case 'PRESIDENT_SIEGE':
      return ['MEMBRE_COMMUN', 'MEMBRE_DU_SIEGE'];

    case 'MEMBRE_PARQUET':
      return ['MEMBRE_DU_PARQUET'];

    case 'MEMBRE_SIEGE':
      return ['MEMBRE_DU_SIEGE'];

    case 'MEMBRE_COMMUN':
      return ['MEMBRE_COMMUN'];

    case 'SECRETAIRE_GENERAL':
    case 'SECRETAIRE_GENERAL_ADJOINT':
    case 'AGENT_DU_POLE_NOMINATION':
      return ['SECRETARIAT_GENERAL'];

    default:
      return assertNever(role);
  }
}
