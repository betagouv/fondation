import { magistratGradeAndJuridiction } from './magistrat-position';

describe('magistratGradeAndJuridiction', () => {
  it.each`
    magistrat                                          | expected
    ${{ grade: 'G1', juridictionCode: 'TJ  ORLEANS' }} | ${'G1 - TJ ORLEANS'}
    ${{ grade: 'G1', juridictionCode: ' CA   LYON ' }} | ${'G1 - CA LYON'}
    ${{ grade: null, juridictionCode: 'TJ  ORLEANS' }} | ${'TJ ORLEANS'}
    ${{ grade: 'HH', juridictionCode: null }}          | ${'HH'}
    ${{ grade: null, juridictionCode: null }}          | ${null}
  `('should write $expected', ({ magistrat, expected }) => {
    expect(magistratGradeAndJuridiction(magistrat)).toBe(expected);
  });
});
