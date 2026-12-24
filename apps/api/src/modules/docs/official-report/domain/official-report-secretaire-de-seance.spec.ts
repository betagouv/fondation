import { RoleEnum } from '../../../shared/role.enum';

import {
  InvalidSecretaireDeSeanceFonction,
  InvalidSecretaireDeSeanceRole,
  OfficialReportSecretaireDeSeance,
} from './official-report-secretaire-de-seance';
import { makeSecretaireDeSeance } from './official-report-test-utils';

describe('OfficialReportSecretaireDeSeance', () => {
  it.each`
    role
    ${RoleEnum.MEMBRE_COMMUN}
    ${RoleEnum.MEMBRE_DU_PARQUET}
    ${RoleEnum.MEMBRE_DU_SIEGE}
  `('should prevent creating a secretaireDeSeance from a $role', ({ role }) => {
    expect(() => OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ role }))).toThrow(
      InvalidSecretaireDeSeanceRole,
    );
  });

  it.each`
    role
    ${RoleEnum.SECRETARIAT_GENERAL}
  `('should allow creating a secretaireDeSeance from a $role', ({ role }) => {
    expect(() => OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ role }))).not.toThrow(
      InvalidSecretaireDeSeanceRole,
    );
  });

  it.each`
    fonctionAuCsm
    ${'PRESIDENT_SIEGE'}
    ${'PRESIDENT_SUPPLEANT_PARQUET'}
    ${'AGENT_DU_POLE_NOMINATION'}
    ${null}
  `(
    'should prevent creating a secretaireDeSeance with the fonction au CSM $fonctionAuCsm',
    ({ fonctionAuCsm }) => {
      expect(() => OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ fonctionAuCsm }))).toThrow(
        InvalidSecretaireDeSeanceFonction,
      );
    },
  );

  it.each`
    fonctionAuCsm
    ${'SECRETAIRE_GENERAL'}
    ${'SECRETAIRE_GENERAL_ADJOINT'}
  `(
    'should allow creating a secretaireDeSeance with the fonction au CSM $fonctionAuCsm',
    ({ fonctionAuCsm }) => {
      expect(() =>
        OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ fonctionAuCsm })),
      ).not.toThrow(InvalidSecretaireDeSeanceFonction);
    },
  );

  describe('#equals', () => {
    it('should be true when ids are equal', () => {
      const first = OfficialReportSecretaireDeSeance.from(
        makeSecretaireDeSeance({ id: 'secretaireDeSeance-1' }),
      );
      const second = OfficialReportSecretaireDeSeance.from(
        makeSecretaireDeSeance({ id: 'secretaireDeSeance-1' }),
      );

      expect(first.equals(second)).toBe(true);
    });

    it('should be false when ids are NOT equal', () => {
      const first = OfficialReportSecretaireDeSeance.from(
        makeSecretaireDeSeance({ id: 'secretaireDeSeance-1' }),
      );
      const second = OfficialReportSecretaireDeSeance.from(
        makeSecretaireDeSeance({ id: 'secretaireDeSeance-2' }),
      );

      expect(first.equals(second)).toBe(false);
    });

    it('should be false when ids are null', () => {
      const first = OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ id: null }));
      const second = OfficialReportSecretaireDeSeance.from(makeSecretaireDeSeance({ id: null }));

      expect(first.equals(second)).toBe(false);
    });
  });
});
