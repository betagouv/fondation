import {
  RapportsCreated,
  RapportsDeleted,
  RapportsRestored,
  type SessionRapport,
  SessionRapports,
} from './session-rapports';

const affectation = { propositionId: 'proposition-1', rapporteurId: 'rapporteur-1' };

function rapport(props: { createdAt?: string; hasContent?: boolean; id: string; isDeleted: boolean }) {
  return {
    ...affectation,
    createdAt: new Date(props.createdAt ?? '2026-03-11T10:00:00Z'),
    hasContent: props.hasContent ?? false,
    id: props.id,
    isDeleted: props.isDeleted,
  };
}

function sync(rapports: SessionRapport[], affectations = [affectation]) {
  const sessionRapports = SessionRapports.from({ rapports, sessionId: 'session-1' });
  sessionRapports.syncWith({ affectations, formation: 'PARQUET' });
  return sessionRapports.messages;
}

describe('SessionRapports', () => {
  it('should create a rapport for a rapporteur newly affected', () => {
    expect(sync([])).toEqual([new RapportsCreated('session-1', 'PARQUET', [affectation])]);
  });

  it('should delete the rapport of a rapporteur taken off a proposition', () => {
    expect(sync([rapport({ id: 'rapport-1', isDeleted: false })], [])).toEqual([
      new RapportsDeleted(['rapport-1']),
    ]);
  });

  it('should restore the rapport of a rapporteur affected again', () => {
    expect(sync([rapport({ id: 'rapport-1', isDeleted: true })])).toEqual([
      new RapportsRestored(['rapport-1']),
    ]);
  });

  it('should leave alone the rapports already in place', () => {
    expect(
      sync([
        rapport({ id: 'rapport-1', isDeleted: false }),
        { ...rapport({ id: 'rapport-2', isDeleted: true }), propositionId: 'proposition-2' },
      ]),
    ).toEqual([]);
  });

  it('should restore no deleted rapport next to an active one', () => {
    expect(
      sync([
        rapport({ id: 'rapport-1', isDeleted: false }),
        rapport({ hasContent: true, id: 'rapport-2', isDeleted: true }),
      ]),
    ).toEqual([]);
  });

  it('should restore only the deleted rapport holding content', () => {
    expect(
      sync([
        rapport({ createdAt: '2026-03-13T10:00:00Z', id: 'rapport-1', isDeleted: true }),
        rapport({ createdAt: '2026-03-11T10:00:00Z', hasContent: true, id: 'rapport-2', isDeleted: true }),
      ]),
    ).toEqual([new RapportsRestored(['rapport-2'])]);
  });

  it('should restore only the latest deleted rapport when none holds content', () => {
    expect(
      sync([
        rapport({ createdAt: '2026-03-11T10:00:00Z', id: 'rapport-1', isDeleted: true }),
        rapport({ createdAt: '2026-03-13T10:00:00Z', id: 'rapport-2', isDeleted: true }),
      ]),
    ).toEqual([new RapportsRestored(['rapport-2'])]);
  });
});
