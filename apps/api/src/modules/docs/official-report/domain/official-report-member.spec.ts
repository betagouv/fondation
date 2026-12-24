import { FormationEnum } from '../../../shared/formation.enum';
import { RoleEnum } from '../../../shared/role.enum';

import {
  InvalidMemberFonction,
  InvalidMemberFormation,
  InvalidMemberRole,
  OfficialReportMember,
} from './official-report-member';
import { makeMember } from './official-report-test-utils';

describe('OfficialReportMember', () => {
  it('should prevent creating a member from an SECRETARIAT_GENERAL', () => {
    expect(() => OfficialReportMember.from(makeMember({ role: 'SECRETARIAT_GENERAL' }))).toThrow(
      InvalidMemberRole,
    );
  });

  it.each`
    role                          | expectedFormation
    ${RoleEnum.MEMBRE_DU_PARQUET} | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_DU_SIEGE}   | ${FormationEnum.PARQUET}
  `(
    `should prevent creating a member with role $role when formation is $expectedFormation`,
    ({ role, expectedFormation }) => {
      expect(() => OfficialReportMember.from(makeMember({ role, expectedFormation }))).toThrow(
        InvalidMemberFormation,
      );
    },
  );

  it.each`
    role                          | expectedFormation
    ${RoleEnum.MEMBRE_COMMUN}     | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_DU_SIEGE}   | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_COMMUN}     | ${FormationEnum.PARQUET}
    ${RoleEnum.MEMBRE_DU_PARQUET} | ${FormationEnum.PARQUET}
  `(
    `should allow creating a member with role $role when formation is $expectedFormation`,
    ({ role, expectedFormation }) => {
      expect(() => OfficialReportMember.from(makeMember({ role, expectedFormation }))).not.toThrow(
        InvalidMemberFormation,
      );
    },
  );

  it.each`
    fonctionAuCsm
    ${'SECRETAIRE_GENERAL'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}
    ${'AGENT_DU_POLE_NOMINATION'}
  `('should prevent creating a member with the fonction au CSM $fonctionAuCsm', ({ fonctionAuCsm }) => {
    expect(() => OfficialReportMember.from(makeMember({ fonctionAuCsm }))).toThrow(InvalidMemberFonction);
  });

  it.each`
    fonctionAuCsm
    ${'PRESIDENT_SIEGE'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'}
    ${null}
  `('should allow creating a member with the fonction au CSM $fonctionAuCsm', ({ fonctionAuCsm }) => {
    expect(() => OfficialReportMember.from(makeMember({ fonctionAuCsm }))).not.toThrow(InvalidMemberFonction);
  });

  describe('#equals', () => {
    it('should be true when ids are equal', () => {
      const first = OfficialReportMember.from(makeMember({ id: 'member-1' }));
      const second = OfficialReportMember.from(makeMember({ id: 'member-1' }));

      expect(first.equals(second)).toBe(true);
    });

    it('should be false when ids are NOT equal', () => {
      const first = OfficialReportMember.from(makeMember({ id: 'member-1' }));
      const second = OfficialReportMember.from(makeMember({ id: 'member-2' }));

      expect(first.equals(second)).toBe(false);
    });
  });
});
