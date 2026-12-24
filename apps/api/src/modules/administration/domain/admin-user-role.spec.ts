import { ADMIN_USER_ROLES_ENUM } from '../../shared/admin-user-role.enum';
import { RoleEnum } from '../../shared/role.enum';
import { USER_FONCTIONS_AU_CSM } from '../../shared/user-fonction-au-csm.enum';

import { AdminUserFonctionAuCsm } from './admin-user-fonction-au-csm';
import { AdminUserRole } from './admin-user-role';

const FONCTIONS_AU_CSM = [...USER_FONCTIONS_AU_CSM, null];

describe('AdminUserRole', () => {
  it('handle all possible combinations without throwing', () => {
    const snapshot = Object.values(RoleEnum).flatMap((role) =>
      FONCTIONS_AU_CSM.map((fonctionAuCsm) => {
        const x = AdminUserRole.from({ fonctionAuCsm, role });
        const result = {
          asString: x.toString(),
          role: x.role,
          fonctionAuCsm: x.fonctionAuCsm,
        };

        return {
          role,
          fonctionAuCsm,
          result,
        };
      }),
    );

    expect(snapshot).toMatchSnapshot();
  });

  it.each`
    role                            | fonctionAuCsm                    | expected
    ${RoleEnum.SECRETARIAT_GENERAL} | ${'SECRETAIRE_GENERAL'}          | ${'SECRETAIRE_GENERAL'}
    ${RoleEnum.SECRETARIAT_GENERAL} | ${'SECRETAIRE_GENERAL_ADJOINT'}  | ${'SECRETAIRE_GENERAL_ADJOINT'}
    ${RoleEnum.SECRETARIAT_GENERAL} | ${'AGENT_DU_POLE_NOMINATION'}    | ${'AGENT_DU_POLE_NOMINATION'}
    ${RoleEnum.SECRETARIAT_GENERAL} | ${null}                          | ${'AGENT_DU_POLE_NOMINATION'}
    ${RoleEnum.MEMBRE_DU_SIEGE}     | ${'PRESIDENT_SIEGE'}             | ${'PRESIDENT_SIEGE'}
    ${RoleEnum.MEMBRE_DU_SIEGE}     | ${'PRESIDENT_SUPPLEANT_SIEGE'}   | ${'PRESIDENT_SUPPLEANT_SIEGE'}
    ${RoleEnum.MEMBRE_DU_SIEGE}     | ${null}                          | ${'MEMBRE_SIEGE'}
    ${RoleEnum.MEMBRE_DU_PARQUET}   | ${'PRESIDENT_PARQUET'}           | ${'PRESIDENT_PARQUET'}
    ${RoleEnum.MEMBRE_DU_PARQUET}   | ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${'PRESIDENT_SUPPLEANT_PARQUET'}
    ${RoleEnum.MEMBRE_DU_PARQUET}   | ${null}                          | ${'MEMBRE_PARQUET'}
    ${RoleEnum.MEMBRE_COMMUN}       | ${null}                          | ${'MEMBRE_COMMUN'}
  `('role=$role, fonctionAuCsm=$fonctionAuCsm -> $expected', ({ role, fonctionAuCsm, expected }) => {
    const adminUserRole = AdminUserRole.from({ fonctionAuCsm, role });
    expect(adminUserRole.toString()).toBe(expected);
  });

  it('should always change the fonction au CSM in the same way', () => {
    const snapshot = Object.values(RoleEnum).flatMap((role) =>
      FONCTIONS_AU_CSM.flatMap((fonctionAuCsm) => {
        return ADMIN_USER_ROLES_ENUM.map((nextRole) => {
          const y = AdminUserRole.from({ fonctionAuCsm, role });
          const x = y.withFonctionAuCsm(AdminUserFonctionAuCsm.from(nextRole));

          const result = x
            ? {
                asString: x.toString(),
                role: x.role,
                fonctionAuCsm: x.fonctionAuCsm,
              }
            : null;

          return {
            role,
            fonctionAuCsm,
            nextRole,
            result,
          };
        });
      }),
    );

    expect(snapshot).toMatchSnapshot();
  });

  it('should change the COMMUN PRESIDENT_SIEGE into MEMBRE_COMMUN', () => {
    const changed = AdminUserRole.from({
      role: 'MEMBRE_COMMUN',
      fonctionAuCsm: 'PRESIDENT_SIEGE',
    }).withFonctionAuCsm(AdminUserFonctionAuCsm.from('MEMBRE_COMMUN'));

    expect(changed).not.toBeNull();
    expect(changed?.role).toBe('MEMBRE_COMMUN');
    expect(changed?.fonctionAuCsm).toBeNull();
  });

  it('should change the secretariat SECRETAIRE_GENERAL into SECRETAIRE_GENERAL_ADJOINT', () => {
    const changed = AdminUserRole.from({
      role: 'SECRETARIAT_GENERAL',
      fonctionAuCsm: 'SECRETAIRE_GENERAL',
    }).withFonctionAuCsm(AdminUserFonctionAuCsm.from('SECRETAIRE_GENERAL_ADJOINT'));

    expect(changed).not.toBeNull();
    expect(changed?.role).toBe('SECRETARIAT_GENERAL');
    expect(changed?.fonctionAuCsm).toBe('SECRETAIRE_GENERAL_ADJOINT');
  });

  it('should change the secretariat SECRETAIRE_GENERAL into MEMBRE SIEGE', () => {
    const changed = AdminUserRole.from({
      role: 'SECRETARIAT_GENERAL',
      fonctionAuCsm: 'SECRETAIRE_GENERAL',
    }).withFonctionAuCsm(AdminUserFonctionAuCsm.from('MEMBRE_SIEGE'));

    expect(changed).not.toBeNull();
    expect(changed?.role).toBe('MEMBRE_DU_SIEGE');
    expect(changed?.fonctionAuCsm).toBeNull();
  });

  it('should NOT change the secretariat SECRETAIRE_GENERAL_ADJOINT into SECRETAIRE_GENERAL_ADJOINT', () => {
    const changed = AdminUserRole.from({
      role: 'SECRETARIAT_GENERAL',
      fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT',
    }).withFonctionAuCsm(AdminUserFonctionAuCsm.from('SECRETAIRE_GENERAL_ADJOINT'));

    expect(changed).toBeNull();
  });

  it.each`
    role                            | fonctionAuCsm                    | expected
    ${RoleEnum.MEMBRE_DU_SIEGE}     | ${'PRESIDENT_SIEGE'}             | ${'MEMBRE_SIEGE'}
    ${RoleEnum.MEMBRE_DU_PARQUET}   | ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${'MEMBRE_PARQUET'}
    ${RoleEnum.MEMBRE_COMMUN}       | ${'PRESIDENT_SIEGE'}             | ${'MEMBRE_COMMUN'}
    ${RoleEnum.SECRETARIAT_GENERAL} | ${'SECRETAIRE_GENERAL'}          | ${'SECRETAIRE_GENERAL_ADJOINT'}
  `(
    'should leave a $role holding $fonctionAuCsm as $expected once their fonction au CSM is taken back',
    ({ role, fonctionAuCsm, expected }) => {
      expect(AdminUserRole.from({ fonctionAuCsm, role }).fonctionAuCsmTakenBack().toString()).toBe(expected);
    },
  );

  it.each`
    role                             | expected
    ${'PRESIDENT_SIEGE'}             | ${'MEMBRE_DU_SIEGE'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${'MEMBRE_DU_PARQUET'}
    ${'MEMBRE_COMMUN'}               | ${'MEMBRE_COMMUN'}
    ${'SECRETAIRE_GENERAL'}          | ${'SECRETARIAT_GENERAL'}
  `('should register a $role as $expected', ({ role, expected }) => {
    expect(AdminUserRole.ofNewAccount(role).role).toBe(expected);
  });
});
