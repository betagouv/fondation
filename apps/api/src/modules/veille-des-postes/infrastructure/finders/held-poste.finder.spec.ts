import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { MagistratDelegate, PosteDelegate } from '../../../../generated/prisma/models';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { DeclaredVacance } from '../../domain/vacance-poste';

import type { DeclaredVacanceFinder } from './declared-vacance.finder';
import { HeldPosteFinder } from './held-poste.finder';

const LEFT: DeclaredVacance = {
  activeHeadIds: [],
  juridictionId: 'TJ  AGEN',
  magistratId: 'magistrat',
  posteId: 7,
  startDate: new DateOnly(2027, 3, 1),
  watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE',
};

describe('HeldPosteFinder', () => {
  let byMagistrat: () => Promise<unknown>;
  let declaredVacances: MockProxy<DeclaredVacanceFinder>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    magistrat: MockProxy<MagistratDelegate>;
    poste: MockProxy<PosteDelegate>;
  };

  beforeEach(async () => {
    declaredVacances = mock();
    prisma = { $transaction: (fn) => fn(prisma), magistrat: mock(), poste: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const finder = new HeldPosteFinder(new Clock(), db, declaredVacances);

    byMagistrat = () => inTransaction(() => finder.byMagistrat({ magistratId: 'magistrat', posteId: 7 }));
    prisma.magistrat.findUnique.mockResolvedValue({ currentPosteId: '7', status: 'INACTIVE' } as never);
  });

  it('tells the former head of a juridiction while their vacance is kept', async () => {
    declaredVacances.byMagistrat.mockResolvedValue(LEFT);

    await expect(byMagistrat()).resolves.toEqual({
      juridictionId: 'TJ  AGEN',
      magistratTenure: 'FORMER',
      watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE',
    });
  });

  it('tells the former magistrat of a poste of the Cour de cassation who holds another one there', async () => {
    prisma.magistrat.findUnique.mockResolvedValue({ currentPosteId: '8', status: 'ACTIVE' } as never);
    prisma.poste.findUnique.mockResolvedValue({
      fonctionId: 'PC',
      gradeId: 'HH',
      juridiction: { codejur: 'CC  PARIS', dateSuppression: null, typeJur: 'CC' },
    } as never);
    declaredVacances.byMagistrat.mockResolvedValue({
      ...LEFT,
      juridictionId: 'CC  PARIS',
      watched: 'CONSEILLER',
    });

    await expect(byMagistrat()).resolves.toEqual({
      juridictionId: 'CC  PARIS',
      magistratTenure: 'FORMER',
      watched: 'CONSEILLER',
    });
  });

  // an import deletes these vacances in a later step: they can still be stored
  it.each<[string, DeclaredVacance]>([
    ['that a successor made lapse', { ...LEFT, activeHeadIds: ['successor'] }],
    ['of a poste no table lists any more', { ...LEFT, watched: null }],
  ])('does not find a vacance %s', async (_, vacance) => {
    declaredVacances.byMagistrat.mockResolvedValue(vacance);

    await expect(byMagistrat()).rejects.toThrow(NotFoundException);
  });

  it('does not find the poste left without a declared vacance', async () => {
    declaredVacances.byMagistrat.mockResolvedValue(null);

    await expect(byMagistrat()).rejects.toThrow(NotFoundException);
  });
});
