import { DateOnly } from '../../../utils/date-only';

import {
  courtOfCassationPoolsOf,
  hasPool,
  pooled,
  positionPoolLabelOf,
  profiledPositionPoolLabelOf,
  profiledPostPoolLabelOf,
  profiledPostsPooled,
} from './pool';

const TODAY = new DateOnly(2026, 12, 15);

function applicationOf(
  id: string,
  props: Partial<{ magistratNominatedOn: DateOnly; status: 'SUBMITTED' | 'WITHDRAWN' }> = {},
) {
  return {
    id,
    magistratNominatedOn: props.magistratNominatedOn ?? null,
    positionProfiled: null,
    profiledPostId: null,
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

  it('leaves out an application to a profiled post', () => {
    expect(pooled([{ ...applicationOf('profiled'), positionProfiled: true }], TODAY)).toEqual([]);
  });

  it('keeps an application to a post of the Cour de cassation that is not profiled', () => {
    const application = { ...applicationOf('not-profiled'), positionProfiled: false };

    expect(pooled([application], TODAY)).toEqual([application]);
  });

  it('keeps an application whose magistrat was nominated before the deposit', () => {
    const application = applicationOf('nominated-before', { magistratNominatedOn: new DateOnly(2026, 6, 1) });

    expect(pooled([application], TODAY)).toEqual([application]);
  });
});

describe('profiledPostsPooled', () => {
  it('groups by profiled post the applications still in the running', () => {
    const sri = { ...applicationOf('sri'), positionProfiled: true, profiledPostId: 'sri' };
    const withdrawn = {
      ...applicationOf('withdrawn', { status: 'WITHDRAWN' }),
      positionProfiled: true,
      profiledPostId: 'sri',
    };
    const notProfiled = { ...applicationOf('not-profiled'), positionProfiled: false };

    expect(profiledPostsPooled([sri, withdrawn, notProfiled], TODAY)).toEqual(new Map([['sri', [sri]]]));
  });
});

describe('profiledPostPoolLabelOf', () => {
  it('names the pool of a profiled post after its position and its precision', () => {
    expect(profiledPostPoolLabelOf({ id: 'sri', position: 'COUNSELLOR', precision: 'chef du SRI' })).toBe(
      'Conseiller (profilé) de la Cour de cassation - chef du SRI',
    );
  });
});

describe('profiledPositionPoolLabelOf', () => {
  it('leaves out the precision of the post', () => {
    expect(profiledPositionPoolLabelOf('COUNSELLOR')).toBe('Conseiller (profilé) de la Cour de cassation');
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

describe('courtOfCassationPoolsOf', () => {
  it('counts the applications of each chamber in their order and of each other position', () => {
    const pools = courtOfCassationPoolsOf(
      [
        { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
        { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
        { chamber: 'FIRST_CIVIL', position: 'CHAMBER_PRESIDENT' },
        { chamber: null, position: 'COUNSELLOR' },
      ],
      [],
    );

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
      [{ applicationCount: 1, chamber: null, profiledPost: null }],
      [{ applicationCount: 0, chamber: null, profiledPost: null }],
    ]);
  });

  it('adds after the pool of a position those of its profiled posts with applications', () => {
    const post = (id: string) => ({ id, position: 'COUNSELLOR' as const, precision: `chef du ${id}` });

    const pools = courtOfCassationPoolsOf(
      [],
      [
        { applicationCount: 2, post: post('SRI') },
        { applicationCount: 0, post: post('SDER') },
      ],
    );

    expect(pools.get('COUNSELLOR')).toEqual([
      { applicationCount: 0, chamber: null, profiledPost: null },
      { applicationCount: 2, chamber: null, profiledPost: { id: 'SRI', precision: 'chef du SRI' } },
    ]);
  });
});
