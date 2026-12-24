// oxlint-disable typescript/unbound-method
import { mock } from 'vitest-mock-extended';

import type {
  PositionVacancyAttachmentDelegate,
  PositionVacancyDelegate,
} from '../../../../generated/prisma/models';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { Files } from '../../../framework/files';
import type { DeclaredVacancy } from '../../domain/position-vacancy';
import type { DeclaredVacancyFinder } from '../finders/declared-vacancy.finder';
import type { HeldPositionFinder } from '../finders/held-position.finder';

import { PositionVacancyRepository } from './position-vacancy.repository';

describe('PositionVacancyRepository', () => {
  it('deletes the files of the lapsed vacancies only', async () => {
    const decision = { id: 'decision', path: ['veille-des-postes', 'decision.pdf'] };
    const prisma = {
      $transaction: (fn: (client: object) => Promise<unknown>): Promise<unknown> => fn(prisma),
      positionVacancy: mock<PositionVacancyDelegate>(),
      positionVacancyAttachment: mock<PositionVacancyAttachmentDelegate>(),
    };
    prisma.positionVacancyAttachment.findMany.mockResolvedValue([{ file: decision }] as never);
    const declaredVacancies = mock<DeclaredVacancyFinder>();
    const ofPresident: DeclaredVacancy = {
      activeHeadIds: ['successor'],
      courtId: 'TJ  AGEN',
      magistratId: 'replaced',
      positionId: 7,
      startDate: new DateOnly(2027, 3, 1),
      watched: 'JUDICIAL_COURT_PRESIDENT',
    };
    declaredVacancies.all.mockResolvedValue([
      ofPresident,
      { ...ofPresident, activeHeadIds: [], courtId: 'TJ  AUCH', magistratId: 'kept', positionId: 9 },
    ]);
    const files = mock<Files>();
    const { db, inTransaction } = await transactionalTest(prisma);
    const repository = new PositionVacancyRepository(
      new Clock(),
      db,
      declaredVacancies,
      files,
      mock<HeldPositionFinder>(),
    );

    await expect(inTransaction(() => repository.deleteLapsed())).resolves.toBe(1);

    const ofLapsed = { OR: [{ magistratId: 'replaced', positionId: 7 }] };
    expect(prisma.positionVacancyAttachment.findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ where: ofLapsed }),
    );
    expect(prisma.positionVacancy.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: ofLapsed });
    expect(files.delete).toHaveBeenCalledExactlyOnceWith([decision]);
  });
});
