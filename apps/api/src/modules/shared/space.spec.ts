import { canReadSpace, spaceOf } from './space';

describe('canReadSpace', () => {
  it('lets a member read the member space only', () => {
    expect(canReadSpace('MEMBRE', { role: 'MEMBRE_DU_SIEGE' })).toBe(true);
    expect(canReadSpace('SECRETARIAT_GENERAL', { role: 'MEMBRE_COMMUN' })).toBe(false);
  });

  it('lets the secretariat read both', () => {
    expect(canReadSpace('MEMBRE', { role: 'ADJOINT_SECRETAIRE_GENERAL' })).toBe(true);
    expect(canReadSpace('SECRETARIAT_GENERAL', { role: 'ADJOINT_SECRETAIRE_GENERAL' })).toBe(true);
  });
});

describe('spaceOf', () => {
  it('gives a member the member space', () => {
    expect(spaceOf({ role: 'MEMBRE_DU_PARQUET' })).toBe('MEMBRE');
  });

  it('gives the secretariat its own space, which it can read', () => {
    const reader = { role: 'ADJOINT_SECRETAIRE_GENERAL' as const };

    expect(spaceOf(reader)).toBe('SECRETARIAT_GENERAL');
    expect(canReadSpace(spaceOf(reader), reader)).toBe(true);
  });
});
