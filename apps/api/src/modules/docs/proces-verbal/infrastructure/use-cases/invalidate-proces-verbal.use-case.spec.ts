// oxlint-disable typescript/unbound-method
import { NotFoundException } from '@nestjs/common';
import { mock, type MockProxy } from 'vitest-mock-extended';

import { ProcesVerbalPropositionDelegate } from '../../../../../generated/prisma/models';
import { transactionalTest } from '../../../../framework/database/transactional-test';
import { DocsPropositionsFinder } from '../../../shared/infrastructure/finders/docs-propositions.finder';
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
        type: 'IssuePropositionsUpdated',
        payload: {
          propositions: [
            { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE', propositionId: 'proposition-id' },
          ],
        },
      }),
    );

  beforeEach(async () => {
    const procesVerbalProposition = mock<ProcesVerbalPropositionDelegate>();
    procesVerbalProposition.findMany.mockResolvedValue([
      { propositionId: 'proposition-id', version: { procesVerbalId: 'proces-verbal-id' } },
    ] as never);

    const { db, inContext } = await transactionalTest({
      $queryRawTyped: vi.fn(),
      procesVerbalProposition,
    });
    run = inContext;

    repository = mock<ProcesVerbalRepository>();
    useCase = new InvalidateProcesVerbalUseCase(
      db,
      mock<DocsPropositionsFinder>(),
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
