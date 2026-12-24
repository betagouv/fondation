import { FormationEnum } from '../../../shared/formation.enum';
import { RoleEnum } from '../../../shared/role.enum';

import {
  InvalidPresidentDeSeanceFonction,
  InvalidPresidentDeSeanceFormation,
  InvalidPresidentDeSeanceRole,
  OfficialReportPresidentDeSeance,
} from './official-report-president-de-seance';
import { makePresidentDeSeance } from './official-report-test-utils';

describe('OfficialReportPresidentDeSeance', () => {
  it('should prevent creating a président de séance from an SECRETARIAT_GENERAL', () => {
    expect(() =>
      OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ role: RoleEnum.SECRETARIAT_GENERAL })),
    ).toThrow(InvalidPresidentDeSeanceRole);
  });

  it.each`
    role                          | expectedFormation
    ${RoleEnum.MEMBRE_DU_PARQUET} | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_DU_SIEGE}   | ${FormationEnum.PARQUET}
  `(
    `should prevent creating a presidentDeSeance with role $role when formation is $formation`,
    ({ role, expectedFormation }) => {
      expect(() =>
        OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ role, expectedFormation })),
      ).toThrow(InvalidPresidentDeSeanceFormation);
    },
  );

  it.each`
    role                          | expectedFormation
    ${RoleEnum.MEMBRE_COMMUN}     | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_DU_SIEGE}   | ${FormationEnum.SIEGE}
    ${RoleEnum.MEMBRE_COMMUN}     | ${FormationEnum.PARQUET}
    ${RoleEnum.MEMBRE_DU_PARQUET} | ${FormationEnum.PARQUET}
  `(
    `should allow creating a presidentDeSeance with role $role when formation is $formation`,
    ({ role, expectedFormation }) => {
      expect(() =>
        OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ role, expectedFormation })),
      ).not.toThrow(InvalidPresidentDeSeanceFormation);
    },
  );

  it.each`
    fonctionAuCsm
    ${'SECRETAIRE_GENERAL'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}
    ${'AGENT_DU_POLE_NOMINATION'}
  `(
    'should prevent creating a presidentDeSeance with the fonction au CSM $fonctionAuCsm',
    ({ fonctionAuCsm }) => {
      expect(() => OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ fonctionAuCsm }))).toThrow(
        InvalidPresidentDeSeanceFonction,
      );
    },
  );

  it.each`
    fonctionAuCsm
    ${'PRESIDENT_SIEGE'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'}
    ${null}
  `(
    'should allow creating a presidentDeSeance with the fonction au CSM $fonctionAuCsm',
    ({ fonctionAuCsm }) => {
      expect(() =>
        OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ fonctionAuCsm })),
      ).not.toThrow(InvalidPresidentDeSeanceFonction);
    },
  );

  describe('#equals', () => {
    it('should be true when ids are equal', () => {
      const first = OfficialReportPresidentDeSeance.from(
        makePresidentDeSeance({ id: 'presidentDeSeance-1' }),
      );
      const second = OfficialReportPresidentDeSeance.from(
        makePresidentDeSeance({ id: 'presidentDeSeance-1' }),
      );

      expect(first.equals(second)).toBe(true);
    });

    it('should be false when ids are NOT equal', () => {
      const first = OfficialReportPresidentDeSeance.from(
        makePresidentDeSeance({ id: 'presidentDeSeance-1' }),
      );
      const second = OfficialReportPresidentDeSeance.from(
        makePresidentDeSeance({ id: 'presidentDeSeance-2' }),
      );

      expect(first.equals(second)).toBe(false);
    });

    it('should NOT compare by id when one is null', () => {
      const first = OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ id: null }));
      const second = OfficialReportPresidentDeSeance.from(
        makePresidentDeSeance({ id: 'presidentDeSeance-1' }),
      );

      expect(first.equals(second)).toBe(false);
    });

    it('should NOT compare by id when both are null', () => {
      const first = OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ id: null }));
      const second = OfficialReportPresidentDeSeance.from(makePresidentDeSeance({ id: null }));

      expect(first.equals(second)).toBe(false);
    });
  });
});
