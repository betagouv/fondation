import { assertNever } from '../../../utils/assert-never';
import { assertIsDefined } from '../../../utils/is-defined';
import type { AdminUserRoleEnum } from '../../shared/admin-user-role.enum';
import type { RoleEnum } from '../../shared/role.enum';
import { isPresidence, UserFonctionAuCsmEnum } from '../../shared/user-fonction-au-csm.enum';

import { AdminUserFonctionAuCsm } from './admin-user-fonction-au-csm';
import { AdminUserRoleGroup, adminUserRoleGroupOf } from './admin-user-role-group';
import { adminUserRoleEnumToFonctionAuCsm, adminUserRoleEnumToIdentityRoles } from './user-enum';

export class AdminUserRole {
  get role(): RoleEnum {
    const output = adminUserRoleEnumToIdentityRoles(this._role);

    if (output.length === 1) return assertIsDefined(output[0]);

    if (this.identityRole === 'MEMBRE_COMMUN' && output.includes(this.identityRole)) {
      return this.identityRole;
    }

    const [filtered] = output.filter((role) => role !== 'MEMBRE_COMMUN');
    return assertIsDefined(filtered);
  }

  get fonctionAuCsm(): UserFonctionAuCsmEnum | null {
    return adminUserRoleEnumToFonctionAuCsm(this._role);
  }

  get group(): AdminUserRoleGroup {
    return adminUserRoleGroupOf(this._role);
  }

  private constructor(
    private readonly _role: AdminUserRoleEnum,
    private readonly identityRole: RoleEnum | null,
  ) {}

  toString(): AdminUserRoleEnum {
    return this._role;
  }

  withFonctionAuCsm(target: AdminUserFonctionAuCsm): AdminUserRole | null {
    const role = target.toString();
    if (role === this._role) return null;

    return new AdminUserRole(role, this.identityRole);
  }

  /** the holder of an exclusive fonction au CSM given to someone else keeps their role, as `FonctionAuCsmTakenBack` leaves it */
  fonctionAuCsmTakenBack(): AdminUserRole {
    const fonctionAuCsm = AdminUserFonctionAuCsm.from(this._role).takenBack().fonctionAuCsm;
    return AdminUserRole.from({ fonctionAuCsm, role: this.role });
  }

  /** a president registered from the administration is a member of their formation rather than a common member */
  static ofNewAccount(role: AdminUserRoleEnum): AdminUserRole {
    return new AdminUserRole(role, null);
  }

  static from(props: { fonctionAuCsm: UserFonctionAuCsmEnum | null; role: RoleEnum }): AdminUserRole {
    switch (props.role) {
      case 'SECRETARIAT_GENERAL':
        switch (props.fonctionAuCsm) {
          case 'SECRETAIRE_GENERAL':
          case 'SECRETAIRE_GENERAL_ADJOINT':
            return new AdminUserRole(props.fonctionAuCsm, props.role);

          default:
            return new AdminUserRole('AGENT_DU_POLE_NOMINATION', props.role);
        }

      case 'MEMBRE_COMMUN':
        return new AdminUserRole(
          AdminUserRole.presidenceOr(props.fonctionAuCsm, 'MEMBRE_COMMUN'),
          props.role,
        );

      case 'MEMBRE_DU_SIEGE':
        return new AdminUserRole(AdminUserRole.presidenceOr(props.fonctionAuCsm, 'MEMBRE_SIEGE'), props.role);

      case 'MEMBRE_DU_PARQUET':
        return new AdminUserRole(
          AdminUserRole.presidenceOr(props.fonctionAuCsm, 'MEMBRE_PARQUET'),
          props.role,
        );

      default:
        return assertNever(props.role);
    }
  }

  private static presidenceOr(
    fonctionAuCsm: UserFonctionAuCsmEnum | null,
    member: AdminUserRoleEnum,
  ): AdminUserRoleEnum {
    return isPresidence(fonctionAuCsm) ? fonctionAuCsm : member;
  }
}
