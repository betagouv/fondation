import { type ExportedGroup, exportedApplicationsOf } from './exported-applications';

function applicationOf(id: string, postId: string, submittedAt: string, lastName = 'MARTIN') {
  return { id, magistrat: { firstName: 'Claire', lastName }, postId, submittedAt: new Date(submittedAt) };
}

const rowsOf = (groups: readonly ExportedGroup<{ id: string }>[]) =>
  groups.map(({ id, rows }) => ({
    id,
    rows: rows.map(({ application, post }) => `${post}: ${application.id}`),
  }));

describe('exportedApplicationsOf', () => {
  it('lists the posts in the order of their group, then the latest deposits of each post first', () => {
    const groups = [
      {
        id: 'ALL' as const,
        posts: [
          { id: 'TJ  NICE', label: 'Nice' },
          { id: 'TJ  GRASSE', label: 'Grasse' },
        ],
      },
    ];
    const applications = [
      applicationOf('grasse-december-2', 'TJ  GRASSE', '2026-12-02T10:00:00Z'),
      applicationOf('nice-december-1', 'TJ  NICE', '2026-12-01T10:00:00Z'),
      applicationOf('nice-december-3', 'TJ  NICE', '2026-12-03T10:00:00Z'),
    ];

    expect(rowsOf(exportedApplicationsOf(groups, applications))).toEqual([
      { id: 'ALL', rows: ['Nice: nice-december-3', 'Nice: nice-december-1', 'Grasse: grasse-december-2'] },
    ]);
  });

  it('keeps each group apart, a post without any application left out, the deposits of a day by name', () => {
    const groups = [
      { id: 'FIRST_PRESIDENT' as const, posts: [{ id: 'CA  LYON', label: 'Lyon' }] },
      {
        id: 'PRESIDENT' as const,
        posts: [
          { id: 'TJ  NICE', label: 'Nice' },
          { id: 'TJ  GRASSE', label: 'Grasse' },
        ],
      },
    ];
    const applications = [
      applicationOf('grasse-zola', 'TJ  GRASSE', '2026-12-01T08:00:00Z', 'ZOLA'),
      applicationOf('grasse-abel', 'TJ  GRASSE', '2026-12-01T10:00:00Z', 'ABEL'),
      applicationOf('lyon', 'CA  LYON', '2026-12-01T10:00:00Z'),
    ];

    expect(rowsOf(exportedApplicationsOf(groups, applications))).toEqual([
      { id: 'FIRST_PRESIDENT', rows: ['Lyon: lyon'] },
      { id: 'PRESIDENT', rows: ['Grasse: grasse-abel', 'Grasse: grasse-zola'] },
    ]);
  });
});
