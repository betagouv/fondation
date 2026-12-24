import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import { isSecretariat, RoleEnum } from '../../../shared/role.enum';
import { isPresidence, UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';

export class OfficialReportMember {
  constructor(
    readonly id: string,
    readonly firstName: string,
    readonly lastName: string,
    readonly gender: GenderEnum,
    readonly sort: number,
    readonly titre: string | null,
    readonly isAbsent: boolean,
  ) {}

  equals(other: OfficialReportMember): boolean {
    return typeof this.id === 'string' && typeof other.id === 'string' && this.id === other.id;
  }

  static recorded(member: {
    firstName: string;
    gender: GenderEnum;
    isAbsent: boolean;
    lastName: string;
    memberId: string;
    sort: number;
    titre: string | null;
  }): OfficialReportMember {
    return new OfficialReportMember(
      member.memberId,
      member.firstName,
      member.lastName,
      member.gender,
      member.sort,
      member.titre,
      member.isAbsent,
    );
  }

  static from(props: {
    titre: string | null;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    expectedFormation: FormationEnum;
    firstName: string;
    gender: GenderEnum;
    id: string;
    isAbsent: boolean;
    lastName: string;
    role: RoleEnum;
    sort: number;
  }): OfficialReportMember {
    if (isSecretariat(props.role)) {
      throw new InvalidMemberRole();
    }

    if (
      (props.expectedFormation === 'PARQUET' && props.role === 'MEMBRE_DU_SIEGE') ||
      (props.expectedFormation === 'SIEGE' && props.role === 'MEMBRE_DU_PARQUET')
    ) {
      throw new InvalidMemberFormation();
    }

    if (props.fonctionAuCsm !== null && !isPresidence(props.fonctionAuCsm)) {
      throw new InvalidMemberFonction();
    }

    return new OfficialReportMember(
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

export class InvalidMemberRole extends Error {}
export class InvalidMemberFormation extends Error {}
export class InvalidMemberFonction extends Error {}
