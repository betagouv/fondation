import { DateOnly } from '../../../utils/date-only';

import { courtOfCassationPoolsOf, coversSeveralPosts, hasPool, pooled, positionPoolLabelOf } from './pool';

const TODAY = new DateOnly(2026, 12, 15);

function applicationOf(
  id: string,
  props: Partial<{ magistratNominatedOn: DateOnly; status: 'SUBMITTED' | 'WITHDRAWN' }> = {},
) {
  return {
    id,
    magistratNominatedOn: props.magistratNominatedOn ?? null,
    status: props.status ?? 'SUBMITTED',
    submittedAt: new Date('2026-12-01T09:00:00Z'),
  };
}

describe('pooled', () => {
  it('keeps a deposited application however old it is', () => {
    const application = { ...applicationOf('deposited'), submittedAt: new Date('2024-01-08T09:00:00Z') };

    expect(pooled([application], TODAY)).toEqual([application]);
  });

  it('leaves out a withdrawn application', () => {
    expect(pooled([applicationOf('withdrawn', { status: 'WITHDRAWN' })], TODAY)).toEqual([]);
  });

  it('leaves out an application the nomination of its magistrat closed', () => {
    const closed = applicationOf('closed', { magistratNominatedOn: new DateOnly(2026, 12, 10) });

    expect(pooled([closed], TODAY)).toEqual([]);
  });

  it('keeps an application whose magistrat was nominated before the deposit', () => {
    const application = applicationOf('nominated-before', { magistratNominatedOn: new DateOnly(2026, 6, 1) });

    expect(pooled([application], TODAY)).toEqual([application]);
  });
});

describe('positionPoolLabelOf', () => {
  it('names the pool of a position after the holders of its tab', () => {
    expect([
      positionPoolLabelOf({ chamber: null, position: 'FIRST_PRESIDENT' }),
      positionPoolLabelOf({ chamber: null, position: 'COUNSELLOR' }),
    ]).toEqual(['Premier président de la Cour de cassation', 'Conseillers de la Cour de cassation']);
  });

  it('names the pool of a chamber after its president', () => {
    expect(positionPoolLabelOf({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' })).toBe(
      'Président de la chambre sociale de la Cour de cassation',
    );
  });
});

describe('hasPool', () => {
  it('gives a pool to each chamber of the chamber presidents and to each other position', () => {
    expect([
      hasPool({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' }),
      hasPool({ chamber: null, position: 'COUNSELLOR' }),
    ]).toEqual([true, true]);
  });

  it('gives no pool to the chamber presidents together nor to a chamber of another position', () => {
    expect([
      hasPool({ chamber: null, position: 'CHAMBER_PRESIDENT' }),
      hasPool({ chamber: 'SOCIAL', position: 'COUNSELLOR' }),
    ]).toEqual([false, false]);
  });
});

describe('coversSeveralPosts', () => {
  it('gathers the profiled posts of a position with its other posts', () => {
    expect(coversSeveralPosts({ chamber: null, position: 'COUNSELLOR' })).toBe(true);
  });

  it('keeps one post in the pool of the first president and of a chamber', () => {
    expect([
      coversSeveralPosts({ chamber: null, position: 'FIRST_PRESIDENT' }),
      coversSeveralPosts({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' }),
    ]).toEqual([false, false]);
  });
});

describe('courtOfCassationPoolsOf', () => {
  it('counts the applications of each chamber in their order and of each other position', () => {
    const pools = courtOfCassationPoolsOf([
      { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
      { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
      { chamber: 'FIRST_CIVIL', position: 'CHAMBER_PRESIDENT' },
      { chamber: null, position: 'COUNSELLOR' },
    ]);

    expect(
      pools.get('CHAMBER_PRESIDENT')?.map(({ applicationCount, chamber }) => [chamber?.id, applicationCount]),
    ).toEqual([
      ['FIRST_CIVIL', 1],
      ['SECOND_CIVIL', 0],
      ['THIRD_CIVIL', 0],
      ['COMMERCIAL', 0],
      ['SOCIAL', 2],
      ['CRIMINAL', 0],
    ]);
    expect([pools.get('COUNSELLOR'), pools.get('FIRST_PRESIDENT')]).toEqual([
      [{ applicationCount: 1, chamber: null }],
      [{ applicationCount: 0, chamber: null }],
    ]);
  });
});
