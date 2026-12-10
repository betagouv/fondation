import { DateOnly } from '../../../utils/date-only';

import { sortedCalls } from './call-for-applications-sorting';

function callOf(props: {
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

describe('sortedCalls', () => {
  it('keeps a call without deadline last, whatever the direction', () => {
    const calls = [
      callOf({ id: 'none' }),
      callOf({ deadline: new DateOnly(2027, 1, 15), id: 'january' }),
      callOf({ deadline: new DateOnly(2027, 3, 1), id: 'march' }),
    ];

    expect(sortedCalls(calls, { sortBy: 'deadline', sortDesc: false }).map(({ id }) => id)).toEqual([
      'january',
      'march',
      'none',
    ]);
    expect(sortedCalls(calls, { sortBy: 'deadline', sortDesc: true }).map(({ id }) => id)).toEqual([
      'march',
      'january',
      'none',
    ]);
  });

  it('lists the unpublished calls before the published ones', () => {
    const calls = [callOf({ id: 'published', status: 'PUBLISHED' }), callOf({ id: 'unpublished' })];

    expect(sortedCalls(calls, { sortBy: 'status', sortDesc: false }).map(({ id }) => id)).toEqual([
      'unpublished',
      'published',
    ]);
  });

  it('lists the general calls before the calls for the Cour de cassation', () => {
    const calls = [callOf({ id: 'ccass', type: 'CCASS' }), callOf({ id: 'general' })];

    expect(sortedCalls(calls, { sortBy: 'type', sortDesc: false }).map(({ id }) => id)).toEqual([
      'general',
      'ccass',
    ]);
  });

  it('lists the latest created first without a column picked even when created the same day', () => {
    const calls = [
      callOf({ createdAt: new Date('2026-11-20T09:00:00Z'), id: 'morning' }),
      callOf({
        createdAt: new Date('2026-11-02T15:00:00Z'),
        deadline: new DateOnly(2027, 1, 15),
        id: 'older',
      }),
      callOf({ createdAt: new Date('2026-11-20T15:00:00Z'), id: 'afternoon' }),
    ];

    expect(sortedCalls(calls, { sortBy: undefined, sortDesc: false }).map(({ id }) => id)).toEqual([
      'afternoon',
      'morning',
      'older',
    ]);
  });

  it('breaks a tie by the latest created', () => {
    const calls = [
      callOf({ createdAt: new Date('2026-11-20T09:00:00Z'), id: 'early' }),
      callOf({ createdAt: new Date('2026-11-20T15:00:00Z'), id: 'late' }),
    ];

    expect(sortedCalls(calls, { sortBy: 'status', sortDesc: false }).map(({ id }) => id)).toEqual([
      'late',
      'early',
    ]);
  });
});
