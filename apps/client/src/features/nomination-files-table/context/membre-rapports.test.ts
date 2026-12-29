import { describe, expect, it } from 'vitest';

import { MembreRapports, type MembreRapport } from './membre-rapports';

const listed = (nominationFileId: string, rapport: MembreRapport) => ({
  name: 'KOFFI Aminata',
  nominationFileId,
  number: 1,
  rapport,
});

describe('MembreRapports', () => {
  it('finds the rapport of a nomination file', () => {
    const model = MembreRapports.fromRapports([
      listed('file-1', { id: 'rapport-1', state: 'IN_PROGRESS' }),
      listed('file-2', { id: 'rapport-2', state: 'NEW' }),
    ]);

    expect(model.rapportFor('file-2')).toEqual({ id: 'rapport-2', state: 'NEW' });
  });

  it('has no rapport for a file the membre does not report on', () => {
    const model = MembreRapports.fromRapports([listed('file-1', { id: 'rapport-1', state: 'IN_PROGRESS' })]);

    expect(model.rapportFor('file-2')).toBeUndefined();
  });

  it('has no rapport when the membre reports on nothing', () => {
    const model = MembreRapports.fromRapports([]);

    expect(model.rapportFor('file-1')).toBeUndefined();
  });
});
