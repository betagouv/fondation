import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import { isSecretariat, RoleEnum } from '../../../shared/role.enum';
import { isPresidence, UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';

export class OfficialReportMembre {
  constructor(
    readonly id: string,
    readonly firstName: string,
    readonly lastName: string,
    readonly gender: GenderEnum,
    readonly sort: number,
    readonly titre: string | null,
    readonly isAbsent: boolean,
  ) {}

  equals(other: OfficialReportMembre): boolean {
    return typeof this.id === 'string' && typeof other.id === 'string' && this.id === other.id;
  }

  static recorded(membre: {
    firstName: string;
    gender: GenderEnum;
    isAbsent: boolean;
    lastName: string;
    membreId: string;
    sort: number;
    titre: string | null;
  }): OfficialReportMembre {
    return new OfficialReportMembre(
      membre.membreId,
      membre.firstName,
      membre.lastName,
      membre.gender,
      membre.sort,
      membre.titre,
      membre.isAbsent,
    );
  }

  static from(props: {
    expectedFormation: FormationEnum;
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    id: string;
    isAbsent: boolean;
    lastName: string;
    role: RoleEnum;
    sort: number;
    titre: string | null;
  }): OfficialReportMembre {
    if (isSecretariat(props.role)) {
      throw new InvalidMembreRole();
    }

    if (
      (props.expectedFormation === 'PARQUET' && props.role === 'MEMBRE_DU_SIEGE') ||
      (props.expectedFormation === 'SIEGE' && props.role === 'MEMBRE_DU_PARQUET')
    ) {
      throw new InvalidMembreFormation();
    }

    if (props.fonctionAuCsm !== null && !isPresidence(props.fonctionAuCsm)) {
      throw new InvalidMembreFonction();
    }

    return new OfficialReportMembre(
      props.id,
      props.firstName,
      props.lastName,
      props.gender,
      props.sort,
      props.titre,
      props.isAbsent,
    );
  }
}

export class InvalidMembreRole extends Error {}
export class InvalidMembreFormation extends Error {}
export class InvalidMembreFonction extends Error {}
