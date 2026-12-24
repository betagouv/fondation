import { currentPositionIdOf } from './current-position';

describe('currentPositionIdOf', () => {
  it.each([
    ['123', 123],
    ['0123', 123],
    [null, Number.NaN],
    [undefined, Number.NaN],
    ['', Number.NaN],
  ] as const)('reads %j as the position %d', (currentPositionId, positionId) => {
    expect(currentPositionIdOf(currentPositionId)).toBe(positionId);
  });
});
