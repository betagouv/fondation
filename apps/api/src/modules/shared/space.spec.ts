import { canReadSpace, spaceOf } from './space';

describe('canReadSpace', () => {
  it('lets a membre read the membre space only', () => {
    expect(canReadSpace('MEMBRE', { role: 'MEMBRE_DU_SIEGE' })).toBe(true);
    expect(canReadSpace('SECRETARIAT_GENERAL', { role: 'MEMBRE_COMMUN' })).toBe(false);
  });

  it('lets the secretariat read both', () => {
    expect(canReadSpace('MEMBRE', { role: 'SECRETARIAT_GENERAL' })).toBe(true);
    expect(canReadSpace('SECRETARIAT_GENERAL', { role: 'SECRETARIAT_GENERAL' })).toBe(true);
  });
});

describe('spaceOf', () => {
  it('gives a membre the membre space', () => {
    expect(spaceOf({ role: 'MEMBRE_DU_PARQUET' })).toBe('MEMBRE');
  });

  it('gives the secretariat its own space, which it can read', () => {
    const reader = { role: 'SECRETARIAT_GENERAL' as const };

    expect(spaceOf(reader)).toBe('SECRETARIAT_GENERAL');
    expect(canReadSpace(spaceOf(reader), reader)).toBe(true);
  });
});
