import { AdminUserRoleEnum } from '../../shared/admin-user-role.enum';
import {
  ExclusiveFonctionAuCsm,
  isExclusiveFonctionAuCsm,
  UserFonctionAuCsmEnum,
} from '../../shared/user-fonction-au-csm.enum';

import { adminUserRoleEnumToFonctionAuCsm } from './user-enum';

export class AdminUserFonctionAuCsm {
  get fonctionAuCsm(): UserFonctionAuCsmEnum | null {
    return adminUserRoleEnumToFonctionAuCsm(this.role);
  }

  /** the fonction taken back from its holder when given to someone else */
  get exclusiveFonctionAuCsm(): ExclusiveFonctionAuCsm | null {
    const fonction = this.fonctionAuCsm;
    return isExclusiveFonctionAuCsm(fonction) ? fonction : null;
  }

  private constructor(private readonly role: AdminUserRoleEnum) {}

  static from(role: AdminUserRoleEnum): AdminUserFonctionAuCsm {
    return new AdminUserFonctionAuCsm(role);
  }

  toString(): AdminUserRoleEnum {
    return this.role;
  }

  takenBack(): AdminUserFonctionAuCsm {
    switch (this.role) {
      case 'PRESIDENT_SUPPLEANT_PARQUET':
      case 'PRESIDENT_PARQUET':
        return new AdminUserFonctionAuCsm('MEMBRE_PARQUET');

      case 'PRESIDENT_SUPPLEANT_SIEGE':
      case 'PRESIDENT_SIEGE':
        return new AdminUserFonctionAuCsm('MEMBRE_SIEGE');

      case 'SECRETAIRE_GENERAL':
        return new AdminUserFonctionAuCsm('SECRETAIRE_GENERAL_ADJOINT');

      case 'SECRETAIRE_GENERAL_ADJOINT':
      case 'MEMBRE_COMMUN':
      case 'MEMBRE_PARQUET':
      case 'MEMBRE_SIEGE':
      case 'AGENT_DU_POLE_NOMINATION':
        return new AdminUserFonctionAuCsm(this.role);
    }
  }
}
