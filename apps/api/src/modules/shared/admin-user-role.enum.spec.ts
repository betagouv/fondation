import { adminUserRoleLabel } from './admin-user-role.enum';

describe('adminUserRoleLabel', () => {
  it.each`
    role                             | gender       | expected
    ${'PRESIDENT_SIEGE'}             | ${'MALE'}    | ${'Président de la formation du siège'}
    ${'PRESIDENT_SIEGE'}             | ${'FEMALE'}  | ${'Présidente de la formation du siège'}
    ${'PRESIDENT_SIEGE'}             | ${undefined} | ${'Président(e) de la formation du siège'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${'MALE'}    | ${'Président suppléant de la formation du parquet'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${'FEMALE'}  | ${'Présidente suppléante de la formation du parquet'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'} | ${undefined} | ${'Président(e) suppléant(e) de la formation du parquet'}
    ${'SECRETAIRE_GENERAL'}          | ${'FEMALE'}  | ${'Secrétaire générale'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}  | ${'FEMALE'}  | ${'Secrétaire générale adjointe'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}  | ${undefined} | ${'Secrétaire général(e) adjoint(e)'}
    ${'AGENT_DU_POLE_NOMINATION'}    | ${'MALE'}    | ${'Agent du pôle nomination'}
    ${'AGENT_DU_POLE_NOMINATION'}    | ${'FEMALE'}  | ${'Agente du pôle nomination'}
    ${'MEMBRE_SIEGE'}                | ${'FEMALE'}  | ${'Membre du siège'}
    ${'MEMBRE_COMMUN'}               | ${undefined} | ${'Membre commun'}
  `('should label $role for the gender $gender as "$expected"', ({ expected, gender, role }) => {
    expect(adminUserRoleLabel(role, gender)).toBe(expected);
  });
});
