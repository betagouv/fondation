import { type ExportedGroup, exportedCandidaturesOf } from './exported-candidatures';

function candidatureOf(id: string, posteId: string, submittedAt: string, lastName = 'MARTIN') {
  return { id, magistrat: { firstName: 'Claire', lastName }, posteId, submittedAt: new Date(submittedAt) };
}

const rowsOf = (groups: readonly ExportedGroup<{ id: string }>[]) =>
  groups.map(({ id, rows }) => ({
    id,
    rows: rows.map(({ candidature, poste }) => `${poste}: ${candidature.id}`),
  }));

describe('exportedCandidaturesOf', () => {
  it('lists the postes in the order of their group, then the latest deposits of each poste first', () => {
    const groups = [
      {
        id: 'ALL' as const,
        postes: [
          { id: 'TJ  NICE', label: 'Nice' },
          { id: 'TJ  GRASSE', label: 'Grasse' },
        ],
      },
    ];
    const candidatures = [
      candidatureOf('grasse-december-2', 'TJ  GRASSE', '2026-12-02T10:00:00Z'),
      candidatureOf('nice-december-1', 'TJ  NICE', '2026-12-01T10:00:00Z'),
      candidatureOf('nice-december-3', 'TJ  NICE', '2026-12-03T10:00:00Z'),
    ];

    expect(rowsOf(exportedCandidaturesOf(groups, candidatures))).toEqual([
      { id: 'ALL', rows: ['Nice: nice-december-3', 'Nice: nice-december-1', 'Grasse: grasse-december-2'] },
    ]);
  });

  it('keeps each group apart, a poste without any candidature left out, the deposits of a day by name', () => {
    const groups = [
      { id: 'PREMIER_PRESIDENT' as const, postes: [{ id: 'CA  LYON', label: 'Lyon' }] },
      {
        id: 'PRESIDENT' as const,
        postes: [
          { id: 'TJ  NICE', label: 'Nice' },
          { id: 'TJ  GRASSE', label: 'Grasse' },
        ],
      },
    ];
    const candidatures = [
      candidatureOf('grasse-zola', 'TJ  GRASSE', '2026-12-01T08:00:00Z', 'ZOLA'),
      candidatureOf('grasse-abel', 'TJ  GRASSE', '2026-12-01T10:00:00Z', 'ABEL'),
      candidatureOf('lyon', 'CA  LYON', '2026-12-01T10:00:00Z'),
    ];

    expect(rowsOf(exportedCandidaturesOf(groups, candidatures))).toEqual([
      { id: 'PREMIER_PRESIDENT', rows: ['Lyon: lyon'] },
      { id: 'PRESIDENT', rows: ['Grasse: grasse-abel', 'Grasse: grasse-zola'] },
    ]);
  });
});
