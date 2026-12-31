import { isOpenJuridictionHeadedByCsm, isRemovedJuridiction } from './juridiction';

const NOW = new Date('2026-11-19T10:00:00Z');

describe('isRemovedJuridiction', () => {
  it.each([
    [null, false],
    [new Date('2011-03-31'), true],
    [new Date('2026-11-19'), true],
    [new Date('2027-01-01'), false],
  ])('removes a juridiction suppressed on %s: %s', (dateSuppression, removed) => {
    expect(isRemovedJuridiction(dateSuppression, NOW)).toBe(removed);
  });
});

describe('isOpenJuridictionHeadedByCsm', () => {
  const OPEN = new Date('2999-12-31');

  it.each([
    ['CA', true],
    ['TSA', true],
    ['TJ', true],
    ['TPI', true],
    ['TGI', false],
    ['CC', false],
  ])('keeps a juridiction of type %s: %s', (typeJur, kept) => {
    expect(isOpenJuridictionHeadedByCsm({ dateSuppression: OPEN, typeJur }, NOW)).toBe(kept);
  });

  it('leaves out a removed juridiction', () => {
    expect(
      isOpenJuridictionHeadedByCsm({ dateSuppression: new Date('2011-04-01'), typeJur: 'TSA' }, NOW),
    ).toBe(false);
  });
});
