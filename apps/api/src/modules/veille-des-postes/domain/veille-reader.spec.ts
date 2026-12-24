import { readsAuthorship, readsVacancyDetails } from './veille-reader';

describe('readsAuthorship', () => {
  it.each([
    [{ role: 'ADJOINT_SECRETAIRE_GENERAL' }, true],
    [{ role: 'MEMBRE_COMMUN' }, false],
    [{ role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads who changed the veille: %s', (reader, reads) => {
    expect(readsAuthorship(reader)).toBe(reads);
  });
});

describe('readsVacancyDetails', () => {
  it.each([
    [{ role: 'ADJOINT_SECRETAIRE_GENERAL' }, true],
    [{ role: 'MEMBRE_COMMUN' }, false],
    [{ role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads the detail and the attachments of a vacancy: %s', (reader, reads) => {
    expect(readsVacancyDetails(reader)).toBe(reads);
  });
});
