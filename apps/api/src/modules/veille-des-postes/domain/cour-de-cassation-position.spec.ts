import {
  courDeCassationPositionOfRank,
  holderServiceOf,
  rankedLolfiPostes,
} from './cour-de-cassation-position';

describe('rankedLolfiPostes', () => {
  it('ranks every LOLFI position by the hierarchy, the counsellors in extraordinary service among the counsellors and the auditors on either grade scale', () => {
    expect(rankedLolfiPostes()).toEqual({
      fonctionIds: ['PP', 'PC', 'C', 'C SE', 'CR', 'ACC', 'ACC', 'ACC', 'ACC'],
      gradeIds: [null, null, null, null, null, 'G2', 'I', 'G1', 'II'],
      ranks: [0, 1, 2, 2, 3, 4, 4, 5, 5],
    });
  });
});

describe('courDeCassationPositionOfRank', () => {
  it('gives the position of a rank', () => {
    expect(courDeCassationPositionOfRank(2)).toBe('COUNSELLOR');
  });
});

describe('holderServiceOf', () => {
  it.each([
    ['C SE', 'EXTRAORDINARY'],
    ['C', 'ORDINARY'],
  ] as const)('gives the function %s an %s service', (fonctionId, service) => {
    expect(holderServiceOf(fonctionId).id).toBe(service);
  });
});
