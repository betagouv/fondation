import { describe, expect, it } from 'vitest';

import { MembreRapports, type MembreRapport } from './membre-rapports';

const listed = (propositionId: string, rapport: MembreRapport) => ({
  name: 'KOFFI Aminata',
  number: 1,
  propositionId,
  rapport,
});

describe('MembreRapports', () => {
  it('finds the rapport of a proposition', () => {
    const model = MembreRapports.fromRapports([
      listed('proposition-1', { id: 'rapport-1', state: 'EN_COURS' }),
      listed('proposition-2', { id: 'rapport-2', state: 'NOUVEAU' }),
    ]);

    expect(model.rapportFor('proposition-2')).toEqual({ id: 'rapport-2', state: 'NOUVEAU' });
  });

  it('has no rapport for a proposition the membre does not report on', () => {
    const model = MembreRapports.fromRapports([
      listed('proposition-1', { id: 'rapport-1', state: 'EN_COURS' }),
    ]);

    expect(model.rapportFor('proposition-2')).toBeUndefined();
  });

  it('has no rapport when the membre reports on nothing', () => {
    const model = MembreRapports.fromRapports([]);

    expect(model.rapportFor('proposition-1')).toBeUndefined();
  });
});
