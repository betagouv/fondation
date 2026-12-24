import { GenderEnum } from '../../../shared/gender.enum';
import { RoleEnum } from '../../../shared/role.enum';
import {
  isSecretaireGeneralOrAdjoint,
  SecretaireGeneralFonction,
  UserFonctionAuCsmEnum,
} from '../../../shared/user-fonction-au-csm.enum';

export class OfficialReportSecretaireDeSeance {
  constructor(
    readonly id: string | null,
    readonly firstName: string,
    readonly lastName: string,
    readonly gender: GenderEnum,
    readonly titre: string | null,
    /** null in a version recorded before the SGA had their own fonction au CSM */
    readonly fonctionAuCsm: SecretaireGeneralFonction | null,
  ) {}

  equals(other: OfficialReportSecretaireDeSeance): boolean {
    return typeof this.id === 'string' && typeof other.id === 'string' && this.id === other.id;
  }

  /** as the version recorded it: the checks ran when the secrétaire de séance was chosen */
  static recorded(props: {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    id: string | null;
    lastName: string;
    titre: string | null;
  }): OfficialReportSecretaireDeSeance {
    return new OfficialReportSecretaireDeSeance(
      props.id,
      props.firstName,
      props.lastName,
      props.gender,
      props.titre,
      isSecretaireGeneralOrAdjoint(props.fonctionAuCsm) ? props.fonctionAuCsm : null,
    );
  }

  static from(props: {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    id: string | null;
    lastName: string;
    role: RoleEnum;
    titre: string | null;
  }): OfficialReportSecretaireDeSeance {
    if (
      props.role === 'MEMBRE_COMMUN' ||
      props.role === 'MEMBRE_DU_PARQUET' ||
      props.role === 'MEMBRE_DU_SIEGE'
    ) {
      throw new InvalidSecretaireDeSeanceRole();
    }

    if (!isSecretaireGeneralOrAdjoint(props.fonctionAuCsm)) {
      throw new InvalidSecretaireDeSeanceFonction();
    }

    return new OfficialReportSecretaireDeSeance(
      props.id,
      props.firstName,
      props.lastName,
      props.gender,
      props.titre,
      props.fonctionAuCsm,
    );
  }
}

export class InvalidSecretaireDeSeanceRole extends Error {}
export class InvalidSecretaireDeSeanceFonction extends Error {}
