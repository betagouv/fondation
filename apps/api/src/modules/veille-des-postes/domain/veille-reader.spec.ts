import { readsAuthorship } from './veille-reader';

describe('readsAuthorship', () => {
  it.each([
    [{ isAdmin: false, role: 'ADJOINT_SECRETAIRE_GENERAL' }, true],
    [{ isAdmin: true, role: 'MEMBRE_DU_SIEGE' }, true],
    [{ isAdmin: false, role: 'MEMBRE_COMMUN' }, false],
    [{ isAdmin: false, role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads who changed the veille: %s', (reader, reads) => {
    expect(readsAuthorship(reader)).toBe(reads);
  });
});
