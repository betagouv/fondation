import { DateOnly } from '../../../utils/date-only';

import {
  courDeCassationViviersOf,
  fonctionVivierLabelOf,
  hasVivier,
  posteProfileVivierLabelOf,
  profiledFonctionVivierLabelOf,
  vivierAmong,
  viviersOfPostesProfiles,
} from './vivier';

const TODAY = new DateOnly(2026, 12, 15);

function candidatureOf(
  id: string,
  props: Partial<{ magistratNominatedOn: DateOnly; status: 'SUBMITTED' | 'WITHDRAWN' }> = {},
) {
  return {
    id,
    magistratNominatedOn: props.magistratNominatedOn ?? null,
    posteProfiled: null,
    posteProfileId: null,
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

  it('leaves out a candidature to a profiled poste', () => {
    expect(vivierAmong([{ ...candidatureOf('profiled'), posteProfiled: true }], TODAY)).toEqual([]);
  });

  it('keeps a candidature to a poste of the Cour de cassation that is not profiled', () => {
    const candidature = { ...candidatureOf('not-profiled'), posteProfiled: false };

    expect(vivierAmong([candidature], TODAY)).toEqual([candidature]);
  });

  it('keeps a candidature whose magistrat was nominated before the deposit', () => {
    const candidature = candidatureOf('nominated-before', { magistratNominatedOn: new DateOnly(2026, 6, 1) });

    expect(vivierAmong([candidature], TODAY)).toEqual([candidature]);
  });
});

describe('viviersOfPostesProfiles', () => {
  it('groups by profiled poste the candidatures still in the running', () => {
    const sri = { ...candidatureOf('sri'), posteProfiled: true, posteProfileId: 'sri' };
    const withdrawn = {
      ...candidatureOf('withdrawn', { status: 'WITHDRAWN' }),
      posteProfiled: true,
      posteProfileId: 'sri',
    };
    const notProfiled = { ...candidatureOf('not-profiled'), posteProfiled: false };

    expect(viviersOfPostesProfiles([sri, withdrawn, notProfiled], TODAY)).toEqual(new Map([['sri', [sri]]]));
  });
});

describe('posteProfileVivierLabelOf', () => {
  it('names the vivier of a profiled poste after its fonction and its precision', () => {
    expect(posteProfileVivierLabelOf({ fonction: 'COUNSELLOR', id: 'sri', precision: 'chef du SRI' })).toBe(
      'Conseiller (profilé) de la Cour de cassation - chef du SRI',
    );
  });
});

describe('profiledFonctionVivierLabelOf', () => {
  it('leaves out the precision of the poste', () => {
    expect(profiledFonctionVivierLabelOf('COUNSELLOR')).toBe('Conseiller (profilé) de la Cour de cassation');
  });
});

describe('fonctionVivierLabelOf', () => {
  it('names the vivier of a fonction after the magistrats of its tab', () => {
    expect([
      fonctionVivierLabelOf({ chamber: null, fonction: 'FIRST_PRESIDENT' }),
      fonctionVivierLabelOf({ chamber: null, fonction: 'COUNSELLOR' }),
    ]).toEqual(['Premier président de la Cour de cassation', 'Conseillers de la Cour de cassation']);
  });

  it('names the vivier of a chamber after its president', () => {
    expect(fonctionVivierLabelOf({ chamber: 'SOCIAL', fonction: 'CHAMBER_PRESIDENT' })).toBe(
      'Président de la chambre sociale de la Cour de cassation',
    );
  });
});

describe('hasVivier', () => {
  it('gives a vivier to each chamber of the chamber presidents and to each other fonction', () => {
    expect([
      hasVivier({ chamber: 'SOCIAL', fonction: 'CHAMBER_PRESIDENT' }),
      hasVivier({ chamber: null, fonction: 'COUNSELLOR' }),
    ]).toEqual([true, true]);
  });

  it('gives no vivier to the chamber presidents together nor to a chamber of another fonction', () => {
    expect([
      hasVivier({ chamber: null, fonction: 'CHAMBER_PRESIDENT' }),
      hasVivier({ chamber: 'SOCIAL', fonction: 'COUNSELLOR' }),
    ]).toEqual([false, false]);
  });
});

describe('courDeCassationViviersOf', () => {
  it('counts the candidatures of each chamber in their order and of each other fonction', () => {
    const viviers = courDeCassationViviersOf(
      [
        { chamber: 'SOCIAL', fonction: 'CHAMBER_PRESIDENT' },
        { chamber: 'SOCIAL', fonction: 'CHAMBER_PRESIDENT' },
        { chamber: 'FIRST_CIVIL', fonction: 'CHAMBER_PRESIDENT' },
        { chamber: null, fonction: 'COUNSELLOR' },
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
      [{ candidatureCount: 1, chamber: null, posteProfile: null }],
      [{ candidatureCount: 0, chamber: null, posteProfile: null }],
    ]);
  });

  it('adds after the vivier of a fonction those of its profiled postes with candidatures', () => {
    const poste = (id: string) => ({ fonction: 'COUNSELLOR' as const, id, precision: `chef du ${id}` });

    const viviers = courDeCassationViviersOf(
      [],
      [
        { candidatureCount: 2, poste: poste('SRI') },
        { candidatureCount: 0, poste: poste('SDER') },
      ],
    );

    expect(viviers.get('COUNSELLOR')).toEqual([
      { candidatureCount: 0, chamber: null, posteProfile: null },
      { candidatureCount: 2, chamber: null, posteProfile: { id: 'SRI', precision: 'chef du SRI' } },
    ]);
  });
});
