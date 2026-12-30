// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { PosteVacancyDelegate } from '../../../../generated/prisma/models';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { Files } from '../../../framework/files';
import type { HeldPosteFinder } from '../finders/held-poste.finder';

import { PosteVacancyRepository } from './poste-vacancy.repository';

describe('PosteVacancyRepository', () => {
  let deleteLapsed: () => Promise<number>;
  let files: MockProxy<Files>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    posteVacancy: MockProxy<PosteVacancyDelegate>;
  };

  beforeEach(async () => {
    files = mock<Files>();
    prisma = { $transaction: (fn) => fn(prisma), posteVacancy: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const repository = new PosteVacancyRepository(new Clock(), db, files, mock<HeldPosteFinder>());

    deleteLapsed = () => inTransaction(() => repository.deleteLapsed());
  });

  it('deletes nothing while every magistrat holds their poste', async () => {
    prisma.posteVacancy.findMany.mockResolvedValue([
      {
        attachments: [],
        magistrat: { currentPosteId: '7', status: 'ACTIVE' },
        magistratId: 'kept',
        posteId: 7,
      },
    ] as never);

    await expect(deleteLapsed()).resolves.toBe(0);

    expect(prisma.posteVacancy.deleteMany).not.toHaveBeenCalled();
    expect(files.delete).not.toHaveBeenCalled();
  });

  it('deletes with their attachments the vacancies of the magistrats LOLFI moved', async () => {
    const decision = { id: 'decision', path: ['veille-des-postes', 'decision.pdf'] };
    prisma.posteVacancy.findMany.mockResolvedValue([
      {
        attachments: [],
        magistrat: { currentPosteId: '7', status: 'ACTIVE' },
        magistratId: 'kept',
        posteId: 7,
      },
      {
        attachments: [{ file: decision }],
        magistrat: { currentPosteId: '8', status: 'ACTIVE' },
        magistratId: 'moved',
        posteId: 7,
      },
    ] as never);

    await expect(deleteLapsed()).resolves.toBe(1);

    expect(prisma.posteVacancy.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { OR: [{ magistratId: 'moved', posteId: 7 }] },
    });
    expect(files.delete).toHaveBeenCalledExactlyOnceWith([decision]);
  });
});
