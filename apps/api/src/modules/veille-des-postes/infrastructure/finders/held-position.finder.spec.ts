import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { MagistratDelegate, PositionDelegate } from '../../../../generated/prisma/models';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { DeclaredVacancy } from '../../domain/position-vacancy';

import type { DeclaredVacancyFinder } from './declared-vacancy.finder';
import { HeldPositionFinder } from './held-position.finder';

const LEFT: DeclaredVacancy = {
  activeHeadIds: [],
  courtId: 'TJ  AGEN',
  headsOpenCourt: true,
  magistrat: { currentPositionId: '7', status: 'INACTIVE' },
  magistratId: 'magistrat',
  positionId: 7,
  startDate: new DateOnly(2027, 3, 1),
};

describe('HeldPositionFinder', () => {
  let byHolder: () => Promise<unknown>;
  let declaredVacancies: MockProxy<DeclaredVacancyFinder>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    magistrat: MockProxy<MagistratDelegate>;
    position: MockProxy<PositionDelegate>;
  };

  beforeEach(async () => {
    declaredVacancies = mock();
    prisma = { $transaction: (fn) => fn(prisma), magistrat: mock(), position: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const finder = new HeldPositionFinder(new Clock(), db, declaredVacancies);

    byHolder = () => inTransaction(() => finder.byHolder({ magistratId: 'magistrat', positionId: 7 }));
    prisma.magistrat.findUnique.mockResolvedValue({ currentPositionId: '7', status: 'INACTIVE' } as never);
  });

  it('tells the former head of a court while their vacancy is kept', async () => {
    declaredVacancies.byHolder.mockResolvedValue(LEFT);

    await expect(byHolder()).resolves.toEqual({ holderStatus: 'FORMER' });
  });

  // an import deletes these vacancies in a later step: they can still be stored
  it.each<[string, DeclaredVacancy]>([
    ['that a successor made lapse', { ...LEFT, activeHeadIds: ['successor'] }],
    ['of a removed court', { ...LEFT, headsOpenCourt: false }],
  ])('does not find a vacancy %s', async (_, vacancy) => {
    declaredVacancies.byHolder.mockResolvedValue(vacancy);

    await expect(byHolder()).rejects.toThrow(NotFoundException);
  });

  it('does not find the vacancy of a position of the Cour de cassation no table lists any more', async () => {
    const inPost = { currentPositionId: '7', status: 'ACTIVE' };
    prisma.magistrat.findUnique.mockResolvedValue(inPost as never);
    prisma.position.findUnique.mockResolvedValue({
      functionId: 'GREF',
      gradeId: 'G2',
      jurisdiction: { codejur: 'CC  PARIS', dateSuppression: null, typeJur: 'CC' },
    } as never);
    declaredVacancies.byHolder.mockResolvedValue({
      ...LEFT,
      courtId: 'CC  PARIS',
      headsOpenCourt: false,
      magistrat: inPost,
    });

    await expect(byHolder()).rejects.toThrow(NotFoundException);
  });
});
