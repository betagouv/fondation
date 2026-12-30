import {
  courDeCassationFonctionOfRank,
  holderServiceOf,
  rankedLolfiPostes,
} from './cour-de-cassation-fonction';

describe('rankedLolfiPostes', () => {
  it('ranks every LOLFI fonction by the hierarchy, the counsellors in extraordinary service among the counsellors and the auditors on either grade scale', () => {
    expect(rankedLolfiPostes()).toEqual({
      fonctionIds: ['PP', 'PC', 'C', 'C SE', 'CR', 'ACC', 'ACC', 'ACC', 'ACC'],
      gradeIds: [null, null, null, null, null, 'G2', 'I', 'G1', 'II'],
      ranks: [0, 1, 2, 2, 3, 4, 4, 5, 5],
    });
  });
});

describe('courDeCassationFonctionOfRank', () => {
  it('gives the fonction of a rank', () => {
    expect(courDeCassationFonctionOfRank(2)).toBe('COUNSELLOR');
  });
});

describe('holderServiceOf', () => {
  it.each([
    ['C SE', 'EXTRAORDINARY'],
    ['C', 'ORDINARY'],
  ] as const)('gives the fonction %s an %s service', (fonctionId, service) => {
    expect(holderServiceOf(fonctionId).id).toBe(service);
  });
});
