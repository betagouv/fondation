// oxlint-disable typescript/unbound-method
import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import { ProcesVerbalNominationFileDelegate } from '../../../../../generated/prisma/models';
import { transactionalTest } from '../../../../framework/database/transactional-test';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { ProcesVerbalRepository } from '../repositories/proces-verbal.repository';

import { InvalidateProcesVerbalUseCase } from './invalidate-proces-verbal.use-case';

describe('InvalidateProcesVerbalUseCase', () => {
  let repository: MockProxy<ProcesVerbalRepository>;
  let run: <T>(handle: () => Promise<T>) => Promise<T>;
  let useCase: InvalidateProcesVerbalUseCase;

  const invalidateTheProcesVerbal = () =>
    run(() =>
      useCase.handle({
        type: 'NominationFilesOutcomeUpdated',
        payload: { files: [{ comment: null, nominationFileId: 'file-id', outcome: 'VALIDATED' }] },
      }),
    );

  beforeEach(async () => {
    const procesVerbalNominationFile = mock<ProcesVerbalNominationFileDelegate>();
    procesVerbalNominationFile.findMany.mockResolvedValue([
      { nominationFileId: 'file-id', version: { procesVerbalId: 'proces-verbal-id' } },
    ] as never);

    const { db, inContext } = await transactionalTest({
      $queryRawTyped: vi.fn(),
      procesVerbalNominationFile,
    });
    run = inContext;

    repository = mock<ProcesVerbalRepository>();
    useCase = new InvalidateProcesVerbalUseCase(
      db,
      mock<DocsNominationFilesFinder>(),
      repository,
      mock<ProcesVerbalVersionFinder>(),
    );
  });

  it('should skip a procès-verbal deleted meanwhile', async () => {
    repository.find.mockRejectedValue(new NotFoundException());

    await invalidateTheProcesVerbal();

    expect(repository.persist).not.toHaveBeenCalled();
  });

  it('should surface any other error loading the procès-verbal', async () => {
    const error = new Error('connection lost');
    repository.find.mockRejectedValue(error);

    await expect(invalidateTheProcesVerbal()).rejects.toBe(error);
  });
});
