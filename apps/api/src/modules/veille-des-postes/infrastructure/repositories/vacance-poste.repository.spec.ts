// oxlint-disable typescript/unbound-method
import { mock } from 'vitest-mock-extended';

import type {
  VacancePosteAttachmentDelegate,
  VacancePosteDelegate,
} from '../../../../generated/prisma/models';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { Files } from '../../../framework/files';
import type { DeclaredVacance } from '../../domain/vacance-poste';
import type { DeclaredVacanceFinder } from '../finders/declared-vacance.finder';
import type { HeldPosteFinder } from '../finders/held-poste.finder';

import { VacancePosteRepository } from './vacance-poste.repository';

describe('VacancePosteRepository', () => {
  it('deletes the files of the lapsed vacances only', async () => {
    const decision = { id: 'decision', path: ['veille-des-postes', 'decision.pdf'] };
    const prisma = {
      $transaction: (fn: (client: object) => Promise<unknown>): Promise<unknown> => fn(prisma),
      vacancePoste: mock<VacancePosteDelegate>(),
      vacancePosteAttachment: mock<VacancePosteAttachmentDelegate>(),
    };
    prisma.vacancePosteAttachment.findMany.mockResolvedValue([{ file: decision }] as never);
    const declaredVacances = mock<DeclaredVacanceFinder>();
    const ofPresident: DeclaredVacance = {
      activeHeadIds: ['successor'],
      juridictionId: 'TJ  AGEN',
      magistratId: 'replaced',
      posteId: 7,
      startDate: new DateOnly(2027, 3, 1),
      watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE',
    };
    declaredVacances.all.mockResolvedValue([
      ofPresident,
      { ...ofPresident, activeHeadIds: [], juridictionId: 'TJ  AUCH', magistratId: 'kept', posteId: 9 },
    ]);
    const files = mock<Files>();
    const { db, inTransaction } = await transactionalTest(prisma);
    const repository = new VacancePosteRepository(
      new Clock(),
      db,
      declaredVacances,
      files,
      mock<HeldPosteFinder>(),
    );

    await expect(inTransaction(() => repository.deleteLapsed())).resolves.toBe(1);

    const ofLapsed = { OR: [{ magistratId: 'replaced', posteId: 7 }] };
    expect(prisma.vacancePosteAttachment.findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ where: ofLapsed }),
    );
    expect(prisma.vacancePoste.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: ofLapsed });
    expect(files.delete).toHaveBeenCalledExactlyOnceWith([decision]);
  });
});
