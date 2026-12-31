import { membreFormationOf, membreRolesOf } from './membre.utils';

describe('membreRolesOf', () => {
  it('keeps every membre when no formation is asked', () => {
    expect(membreRolesOf([])).toEqual(['MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE']);
  });

  it('keeps the membres of the asked formations only', () => {
    expect(membreRolesOf(['COMMUN', 'SIEGE'])).toEqual(['MEMBRE_COMMUN', 'MEMBRE_DU_SIEGE']);
  });
});

describe('membreFormationOf', () => {
  it('names the formation of a membre', () => {
    expect(membreFormationOf('MEMBRE_DU_PARQUET')).toEqual({ id: 'PARQUET', label: 'Parquet' });
  });
});
