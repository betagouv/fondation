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
  magistratId: 'magistrat',
  positionId: 7,
  startDate: new DateOnly(2027, 3, 1),
  watched: 'JUDICIAL_COURT_PRESIDENT',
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

    await expect(byHolder()).resolves.toEqual({
      courtId: 'TJ  AGEN',
      holderStatus: 'FORMER',
      watched: 'JUDICIAL_COURT_PRESIDENT',
    });
  });

  it('tells the former holder of a position of the Cour de cassation who holds another one there', async () => {
    prisma.magistrat.findUnique.mockResolvedValue({ currentPositionId: '8', status: 'ACTIVE' } as never);
    prisma.position.findUnique.mockResolvedValue({
      functionId: 'PC',
      gradeId: 'HH',
      jurisdiction: { codejur: 'CC  PARIS', dateSuppression: null, typeJur: 'CC' },
    } as never);
    declaredVacancies.byHolder.mockResolvedValue({ ...LEFT, courtId: 'CC  PARIS', watched: 'COUNSELLOR' });

    await expect(byHolder()).resolves.toEqual({
      courtId: 'CC  PARIS',
      holderStatus: 'FORMER',
      watched: 'COUNSELLOR',
    });
  });

  // an import deletes these vacancies in a later step: they can still be stored
  it.each<[string, DeclaredVacancy]>([
    ['that a successor made lapse', { ...LEFT, activeHeadIds: ['successor'] }],
    ['of a position no table lists any more', { ...LEFT, watched: null }],
  ])('does not find a vacancy %s', async (_, vacancy) => {
    declaredVacancies.byHolder.mockResolvedValue(vacancy);

    await expect(byHolder()).rejects.toThrow(NotFoundException);
  });

  it('does not find the position left without a declared vacancy', async () => {
    declaredVacancies.byHolder.mockResolvedValue(null);

    await expect(byHolder()).rejects.toThrow(NotFoundException);
  });
});
