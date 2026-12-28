import { DateOnly } from '../../../utils/date-only';

import { sortedAppels } from './appel-a-candidatures-sorting';

function appelOf(props: {
  createdAt?: Date;
  deadline?: DateOnly | null;
  id: string;
  status?: 'PUBLISHED';
  type?: 'CCASS';
}) {
  return {
    createdAt: props.createdAt ?? new Date('2026-11-01T09:00:00Z'),
    deadline: props.deadline ?? null,
    id: props.id,
    publishedOn: null,
    status: props.status ?? 'UNPUBLISHED',
    type: props.type ?? 'GENERAL',
  } as const;
}

describe('sortedAppels', () => {
  it('keeps an appel without deadline last, whatever the direction', () => {
    const appels = [
      appelOf({ id: 'none' }),
      appelOf({ deadline: new DateOnly(2027, 1, 15), id: 'january' }),
      appelOf({ deadline: new DateOnly(2027, 3, 1), id: 'march' }),
    ];

    expect(sortedAppels(appels, { sortBy: 'deadline', sortDesc: false }).map(({ id }) => id)).toEqual([
      'january',
      'march',
      'none',
    ]);
    expect(sortedAppels(appels, { sortBy: 'deadline', sortDesc: true }).map(({ id }) => id)).toEqual([
      'march',
      'january',
      'none',
    ]);
  });

  it('lists the unpublished appels before the published ones', () => {
    const appels = [appelOf({ id: 'published', status: 'PUBLISHED' }), appelOf({ id: 'unpublished' })];

    expect(sortedAppels(appels, { sortBy: 'status', sortDesc: false }).map(({ id }) => id)).toEqual([
      'unpublished',
      'published',
    ]);
  });

  it('lists the general appels before the appels for the Cour de cassation', () => {
    const appels = [appelOf({ id: 'ccass', type: 'CCASS' }), appelOf({ id: 'general' })];

    expect(sortedAppels(appels, { sortBy: 'type', sortDesc: false }).map(({ id }) => id)).toEqual([
      'general',
      'ccass',
    ]);
  });

  it('lists the latest created first without a column picked even when created the same day', () => {
    const appels = [
      appelOf({ createdAt: new Date('2026-11-20T09:00:00Z'), id: 'morning' }),
      appelOf({
        createdAt: new Date('2026-11-02T15:00:00Z'),
        deadline: new DateOnly(2027, 1, 15),
        id: 'older',
      }),
      appelOf({ createdAt: new Date('2026-11-20T15:00:00Z'), id: 'afternoon' }),
    ];

    expect(sortedAppels(appels, { sortBy: undefined, sortDesc: false }).map(({ id }) => id)).toEqual([
      'afternoon',
      'morning',
      'older',
    ]);
  });

  it('breaks a tie by the latest created', () => {
    const appels = [
      appelOf({ createdAt: new Date('2026-11-20T09:00:00Z'), id: 'early' }),
      appelOf({ createdAt: new Date('2026-11-20T15:00:00Z'), id: 'late' }),
    ];

    expect(sortedAppels(appels, { sortBy: 'status', sortDesc: false }).map(({ id }) => id)).toEqual([
      'late',
      'early',
    ]);
  });
});
