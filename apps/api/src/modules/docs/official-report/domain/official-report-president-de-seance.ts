import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import { isSecretariat, RoleEnum } from '../../../shared/role.enum';
import { isPresidence, Presidence, UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';

export class OfficialReportPresidentDeSeance {
  constructor(
    readonly id: string | null,
    readonly firstName: string,
    readonly lastName: string,
    readonly gender: GenderEnum,
    readonly titre: string | null,
    readonly fonctionAuCsm: Presidence | null,
  ) {}

  equals(other: OfficialReportPresidentDeSeance): boolean {
    return typeof other.id === 'string' && typeof this.id === 'string' && other.id === this.id;
  }

  /** as the version recorded it: the checks ran when the président de séance was chosen */
  static recorded(props: {
    titre: string | null;
    firstName: string;
    gender: GenderEnum;
    id: string | null;
    lastName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
  }): OfficialReportPresidentDeSeance {
    return new OfficialReportPresidentDeSeance(
      props.id,
      props.firstName,
      props.lastName,
      props.gender,
      props.titre,
      isPresidence(props.fonctionAuCsm) ? props.fonctionAuCsm : null,
    );
  }

  static from(props: {
    titre: string | null;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    expectedFormation: FormationEnum;
    firstName: string;
    gender: GenderEnum;
    id: string | null;
    lastName: string;
    role: RoleEnum;
    sort: number;
  }): OfficialReportPresidentDeSeance {
    if (isSecretariat(props.role)) {
      throw new InvalidPresidentDeSeanceRole();
    }

    if (
      (props.expectedFormation === 'PARQUET' && props.role === 'MEMBRE_DU_SIEGE') ||
      (props.expectedFormation === 'SIEGE' && props.role === 'MEMBRE_DU_PARQUET')
    ) {
      throw new InvalidPresidentDeSeanceFormation();
    }

    if (props.fonctionAuCsm !== null && !isPresidence(props.fonctionAuCsm)) {
      throw new InvalidPresidentDeSeanceFonction();
    }

    return new OfficialReportPresidentDeSeance(
      props.id,
      props.firstName,
      props.lastName,
      props.gender,
      props.titre,
      props.fonctionAuCsm,
    );
  }
}

export class InvalidPresidentDeSeanceRole extends Error {}
export class InvalidPresidentDeSeanceFormation extends Error {}
export class InvalidPresidentDeSeanceFonction extends Error {}
