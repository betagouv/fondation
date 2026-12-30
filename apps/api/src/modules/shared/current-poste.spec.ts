import { currentPosteIdOf } from './current-poste';

describe('currentPosteIdOf', () => {
  it.each([
    ['123', 123],
    ['0123', 123],
    [null, Number.NaN],
    [undefined, Number.NaN],
    ['', Number.NaN],
  ] as const)('reads %j as the poste %d', (currentPosteId, posteId) => {
    expect(currentPosteIdOf(currentPosteId)).toBe(posteId);
  });
});
