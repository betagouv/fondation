import { DateOnly } from '../../../utils/date-only';

import { pooled, positionPoolLabelOf } from './pool';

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
    expect([positionPoolLabelOf('FIRST_PRESIDENT'), positionPoolLabelOf('COUNSELLOR')]).toEqual([
      'Premier président de la Cour de cassation',
      'Conseillers de la Cour de cassation',
    ]);
  });
});
