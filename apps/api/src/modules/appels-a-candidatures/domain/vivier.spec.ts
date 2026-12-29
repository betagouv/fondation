import { DateOnly } from '../../../utils/date-only';

import {
  courDeCassationViviersOf,
  hasVivier,
  positionVivierLabelOf,
  profiledPositionVivierLabelOf,
  profiledPostVivierLabelOf,
  vivierAmong,
  viviersOfProfiledPosts,
} from './vivier';

const TODAY = new DateOnly(2026, 12, 15);

function candidatureOf(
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

describe('vivierAmong', () => {
  it('keeps a deposited candidature however old it is', () => {
    const candidature = { ...candidatureOf('deposited'), submittedAt: new Date('2024-01-08T09:00:00Z') };

    expect(vivierAmong([candidature], TODAY)).toEqual([candidature]);
  });

  it('leaves out a withdrawn candidature', () => {
    expect(vivierAmong([candidatureOf('withdrawn', { status: 'WITHDRAWN' })], TODAY)).toEqual([]);
  });

  it('leaves out a candidature the nomination of its magistrat closed', () => {
    const closed = candidatureOf('closed', { magistratNominatedOn: new DateOnly(2026, 12, 10) });

    expect(vivierAmong([closed], TODAY)).toEqual([]);
  });

  it('leaves out a candidature to a profiled post', () => {
    expect(vivierAmong([{ ...candidatureOf('profiled'), positionProfiled: true }], TODAY)).toEqual([]);
  });

  it('keeps a candidature to a post of the Cour de cassation that is not profiled', () => {
    const candidature = { ...candidatureOf('not-profiled'), positionProfiled: false };

    expect(vivierAmong([candidature], TODAY)).toEqual([candidature]);
  });

  it('keeps a candidature whose magistrat was nominated before the deposit', () => {
    const candidature = candidatureOf('nominated-before', { magistratNominatedOn: new DateOnly(2026, 6, 1) });

    expect(vivierAmong([candidature], TODAY)).toEqual([candidature]);
  });
});

describe('viviersOfProfiledPosts', () => {
  it('groups by profiled post the candidatures still in the running', () => {
    const sri = { ...candidatureOf('sri'), positionProfiled: true, profiledPostId: 'sri' };
    const withdrawn = {
      ...candidatureOf('withdrawn', { status: 'WITHDRAWN' }),
      positionProfiled: true,
      profiledPostId: 'sri',
    };
    const notProfiled = { ...candidatureOf('not-profiled'), positionProfiled: false };

    expect(viviersOfProfiledPosts([sri, withdrawn, notProfiled], TODAY)).toEqual(new Map([['sri', [sri]]]));
  });
});

describe('profiledPostVivierLabelOf', () => {
  it('names the vivier of a profiled post after its position and its precision', () => {
    expect(profiledPostVivierLabelOf({ id: 'sri', position: 'COUNSELLOR', precision: 'chef du SRI' })).toBe(
      'Conseiller (profilé) de la Cour de cassation - chef du SRI',
    );
  });
});

describe('profiledPositionVivierLabelOf', () => {
  it('leaves out the precision of the post', () => {
    expect(profiledPositionVivierLabelOf('COUNSELLOR')).toBe('Conseiller (profilé) de la Cour de cassation');
  });
});

describe('positionVivierLabelOf', () => {
  it('names the vivier of a position after the holders of its tab', () => {
    expect([
      positionVivierLabelOf({ chamber: null, position: 'FIRST_PRESIDENT' }),
      positionVivierLabelOf({ chamber: null, position: 'COUNSELLOR' }),
    ]).toEqual(['Premier président de la Cour de cassation', 'Conseillers de la Cour de cassation']);
  });

  it('names the vivier of a chamber after its president', () => {
    expect(positionVivierLabelOf({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' })).toBe(
      'Président de la chambre sociale de la Cour de cassation',
    );
  });
});

describe('hasVivier', () => {
  it('gives a vivier to each chamber of the chamber presidents and to each other position', () => {
    expect([
      hasVivier({ chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' }),
      hasVivier({ chamber: null, position: 'COUNSELLOR' }),
    ]).toEqual([true, true]);
  });

  it('gives no vivier to the chamber presidents together nor to a chamber of another position', () => {
    expect([
      hasVivier({ chamber: null, position: 'CHAMBER_PRESIDENT' }),
      hasVivier({ chamber: 'SOCIAL', position: 'COUNSELLOR' }),
    ]).toEqual([false, false]);
  });
});

describe('courDeCassationViviersOf', () => {
  it('counts the candidatures of each chamber in their order and of each other position', () => {
    const viviers = courDeCassationViviersOf(
      [
        { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
        { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
        { chamber: 'FIRST_CIVIL', position: 'CHAMBER_PRESIDENT' },
        { chamber: null, position: 'COUNSELLOR' },
      ],
      [],
    );

    expect(
      viviers
        .get('CHAMBER_PRESIDENT')
        ?.map(({ candidatureCount, chamber }) => [chamber?.id, candidatureCount]),
    ).toEqual([
      ['FIRST_CIVIL', 1],
      ['SECOND_CIVIL', 0],
      ['THIRD_CIVIL', 0],
      ['COMMERCIAL', 0],
      ['SOCIAL', 2],
      ['CRIMINAL', 0],
    ]);
    expect([viviers.get('COUNSELLOR'), viviers.get('FIRST_PRESIDENT')]).toEqual([
      [{ candidatureCount: 1, chamber: null, profiledPost: null }],
      [{ candidatureCount: 0, chamber: null, profiledPost: null }],
    ]);
  });

  it('adds after the vivier of a position those of its profiled posts with candidatures', () => {
    const post = (id: string) => ({ id, position: 'COUNSELLOR' as const, precision: `chef du ${id}` });

    const viviers = courDeCassationViviersOf(
      [],
      [
        { candidatureCount: 2, post: post('SRI') },
        { candidatureCount: 0, post: post('SDER') },
      ],
    );

    expect(viviers.get('COUNSELLOR')).toEqual([
      { candidatureCount: 0, chamber: null, profiledPost: null },
      { candidatureCount: 2, chamber: null, profiledPost: { id: 'SRI', precision: 'chef du SRI' } },
    ]);
  });
});
