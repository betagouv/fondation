import { ADMIN_USER_ROLES_ENUM, AdminUserRoleEnum } from '../../shared/admin-user-role.enum';

import { AdminUserFonctionAuCsm } from './admin-user-fonction-au-csm';

describe('AdminUserFonctionAuCsm', () => {
  it('should always map to the same values', () => {
    const fixtures = ADMIN_USER_ROLES_ENUM.map((input) => {
      const { fonctionAuCsm } = AdminUserFonctionAuCsm.from(input);
      return { fonctionAuCsm, input };
    });

    expect(fixtures).toMatchSnapshot();
  });

  it.each`
    source                                                       | expected
    ${'PRESIDENT_SUPPLEANT_PARQUET' satisfies AdminUserRoleEnum} | ${'MEMBRE_PARQUET' satisfies AdminUserRoleEnum}
    ${'PRESIDENT_SUPPLEANT_SIEGE' satisfies AdminUserRoleEnum}   | ${'MEMBRE_SIEGE' satisfies AdminUserRoleEnum}
    ${'PRESIDENT_PARQUET' satisfies AdminUserRoleEnum}           | ${'MEMBRE_PARQUET' satisfies AdminUserRoleEnum}
    ${'PRESIDENT_SIEGE' satisfies AdminUserRoleEnum}             | ${'MEMBRE_SIEGE' satisfies AdminUserRoleEnum}
    ${'SECRETAIRE_GENERAL' satisfies AdminUserRoleEnum}          | ${'SECRETAIRE_GENERAL_ADJOINT' satisfies AdminUserRoleEnum}
  `(
    `should take the fonction au CSM back from $source -> $expected`,
    ({ source, expected }: { expected: AdminUserRoleEnum; source: AdminUserRoleEnum }) => {
      expect(AdminUserFonctionAuCsm.from(source).takenBack().toString()).toBe(expected);
    },
  );
});
