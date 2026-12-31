import { readsAuthorship, readsCandidatureComments, readsVacanceDetails } from './veille-des-postes-reader';

describe('readsAuthorship', () => {
  it.each([
    [{ role: 'SECRETARIAT_GENERAL' }, true],
    [{ role: 'MEMBRE_COMMUN' }, false],
    [{ role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads who changed the veille des postes: %s', (reader, reads) => {
    expect(readsAuthorship(reader)).toBe(reads);
  });
});

describe('readsCandidatureComments', () => {
  it.each([
    [{ role: 'SECRETARIAT_GENERAL' }, true],
    [{ role: 'MEMBRE_COMMUN' }, false],
    [{ role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads the comments of a candidature: %s', (reader, reads) => {
    expect(readsCandidatureComments(reader)).toBe(reads);
  });
});

describe('readsVacanceDetails', () => {
  it.each([
    [{ role: 'SECRETARIAT_GENERAL' }, true],
    [{ role: 'MEMBRE_COMMUN' }, false],
    [{ role: 'MEMBRE_DU_SIEGE' }, false],
  ] as const)('tells whether %j reads the detail and the attachments of a vacance: %s', (reader, reads) => {
    expect(readsVacanceDetails(reader)).toBe(reads);
  });
});
