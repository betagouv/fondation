import { FormationEnum } from '../../../shared/formation.enum';
import { RoleEnum } from '../../../shared/role.enum';

import {
  InvalidMembreFonction,
  InvalidMembreFormation,
  InvalidMembreRole,
  ProcesVerbalMembre,
} from './proces-verbal-membre';
import { makeMembre } from './proces-verbal-test-utils';

describe('ProcesVerbalMembre', () => {
  it('should prevent creating a membre from an SECRETARIAT_GENERAL', () => {
    expect(() => ProcesVerbalMembre.from(makeMembre({ role: 'SECRETARIAT_GENERAL' }))).toThrow(
      InvalidMembreRole,
    );
  });

  it.each`
    role                          | expectedFormation
    ${RoleEnum.MEMBRE_DU_PARQUET} | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_DU_SIEGE}   | ${FormationEnum.PARQUET}
  `(
    `should prevent creating a membre with role $role when formation is $expectedFormation`,
    ({ role, expectedFormation }) => {
      expect(() => ProcesVerbalMembre.from(makeMembre({ role, expectedFormation }))).toThrow(
        InvalidMembreFormation,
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
    `should allow creating a membre with role $role when formation is $expectedFormation`,
    ({ role, expectedFormation }) => {
      expect(() => ProcesVerbalMembre.from(makeMembre({ role, expectedFormation }))).not.toThrow(
        InvalidMembreFormation,
      );
    },
  );

  it.each`
    fonctionAuCsm
    ${'SECRETAIRE_GENERAL'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}
    ${'AGENT_DU_POLE_NOMINATION'}
  `('should prevent creating a membre with the fonction au CSM $fonctionAuCsm', ({ fonctionAuCsm }) => {
    expect(() => ProcesVerbalMembre.from(makeMembre({ fonctionAuCsm }))).toThrow(InvalidMembreFonction);
  });

  it.each`
    fonctionAuCsm
    ${'PRESIDENT_SIEGE'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'}
    ${null}
  `('should allow creating a membre with the fonction au CSM $fonctionAuCsm', ({ fonctionAuCsm }) => {
    expect(() => ProcesVerbalMembre.from(makeMembre({ fonctionAuCsm }))).not.toThrow(InvalidMembreFonction);
  });

  describe('#equals', () => {
    it('should be true when ids are equal', () => {
      const first = ProcesVerbalMembre.from(makeMembre({ id: 'membre-1' }));
      const second = ProcesVerbalMembre.from(makeMembre({ id: 'membre-1' }));

      expect(first.equals(second)).toBe(true);
    });

    it('should be false when ids are NOT equal', () => {
      const first = ProcesVerbalMembre.from(makeMembre({ id: 'membre-1' }));
      const second = ProcesVerbalMembre.from(makeMembre({ id: 'membre-2' }));

      expect(first.equals(second)).toBe(false);
    });
  });
});
