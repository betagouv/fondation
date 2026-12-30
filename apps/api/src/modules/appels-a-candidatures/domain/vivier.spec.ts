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
    expect(posteProfileVivierLabelOf({ fonction: 'CONSEILLER', id: 'sri', precision: 'chef du SRI' })).toBe(
      'Conseiller (profilé) de la Cour de cassation - chef du SRI',
    );
  });
});

describe('profiledFonctionVivierLabelOf', () => {
  it('leaves out the precision of the poste', () => {
    expect(profiledFonctionVivierLabelOf('CONSEILLER')).toBe('Conseiller (profilé) de la Cour de cassation');
  });
});

describe('fonctionVivierLabelOf', () => {
  it('names the vivier of a fonction after the magistrats of its tab', () => {
    expect([
      fonctionVivierLabelOf({ chambre: null, fonction: 'PREMIER_PRESIDENT' }),
      fonctionVivierLabelOf({ chambre: null, fonction: 'CONSEILLER' }),
    ]).toEqual(['Premier président de la Cour de cassation', 'Conseillers de la Cour de cassation']);
  });

  it('names the vivier of a chambre after its president', () => {
    expect(fonctionVivierLabelOf({ chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE' })).toBe(
      'Président de la chambre sociale de la Cour de cassation',
    );
  });
});

describe('hasVivier', () => {
  it('gives a vivier to each chambre of the présidents de chambre and to each other fonction', () => {
    expect([
      hasVivier({ chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE' }),
      hasVivier({ chambre: null, fonction: 'CONSEILLER' }),
    ]).toEqual([true, true]);
  });

  it('gives no vivier to the présidents de chambre together nor to a chambre of another fonction', () => {
    expect([
      hasVivier({ chambre: null, fonction: 'PRESIDENT_DE_CHAMBRE' }),
      hasVivier({ chambre: 'SOCIALE', fonction: 'CONSEILLER' }),
    ]).toEqual([false, false]);
  });
});

describe('courDeCassationViviersOf', () => {
  it('counts the candidatures of each chambre in their order and of each other fonction', () => {
    const viviers = courDeCassationViviersOf(
      [
        { chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE' },
        { chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE' },
        { chambre: 'PREMIERE_CIVILE', fonction: 'PRESIDENT_DE_CHAMBRE' },
        { chambre: null, fonction: 'CONSEILLER' },
      ],
      [],
    );

    expect(
      viviers
        .get('PRESIDENT_DE_CHAMBRE')
        ?.map(({ candidatureCount, chambre }) => [chambre?.id, candidatureCount]),
    ).toEqual([
      ['PREMIERE_CIVILE', 1],
      ['DEUXIEME_CIVILE', 0],
      ['TROISIEME_CIVILE', 0],
      ['COMMERCIALE', 0],
      ['SOCIALE', 2],
      ['CRIMINELLE', 0],
    ]);
    expect([viviers.get('CONSEILLER'), viviers.get('PREMIER_PRESIDENT')]).toEqual([
      [{ candidatureCount: 1, chambre: null, posteProfile: null }],
      [{ candidatureCount: 0, chambre: null, posteProfile: null }],
    ]);
  });

  it('adds after the vivier of a fonction those of its profiled postes with candidatures', () => {
    const poste = (id: string) => ({ fonction: 'CONSEILLER' as const, id, precision: `chef du ${id}` });

    const viviers = courDeCassationViviersOf(
      [],
      [
        { candidatureCount: 2, poste: poste('SRI') },
        { candidatureCount: 0, poste: poste('SDER') },
      ],
    );

    expect(viviers.get('CONSEILLER')).toEqual([
      { candidatureCount: 0, chambre: null, posteProfile: null },
      { candidatureCount: 2, chambre: null, posteProfile: { id: 'SRI', precision: 'chef du SRI' } },
    ]);
  });
});
