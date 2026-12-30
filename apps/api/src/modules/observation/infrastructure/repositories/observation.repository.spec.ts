// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import { Prisma } from '../../../../generated/prisma/client';
import type { ObservationDelegate } from '../../../../generated/prisma/models';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import type { Files } from '../../../framework/files/files';
import type { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { Observation, ObservationAlreadyExist } from '../../domain/observation';

import { ObservationRepository } from './observation.repository';

const CREATION = {
  createdByUserId: 'user-1',
  dateReception: new Date(2026, 4, 2),
  description: null,
  files: [],
  linkedAttachments: [],
  magistratId: 'magistrat-1',
  sessionId: 'session-1',
};

// another membre created the same observation between the read and the write
const UNIQUE_VIOLATION = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
  clientVersion: 'test',
  code: 'P2002',
});

describe('ObservationRepository', () => {
  let persist: (observation: Observation) => Promise<void>;
  let persistAll: (observations: readonly Observation[]) => Promise<void>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    observation: MockProxy<ObservationDelegate>;
  };

  beforeEach(async () => {
    prisma = { $transaction: (fn) => fn(prisma), observation: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    const repository = new ObservationRepository(new Clock(), db, mock<Files>(), mock<TransparenceService>());

    persist = (observation) => inTransaction(() => repository.persist(observation));
    persistAll = (observations) => inTransaction(() => repository.persistAll(observations));
  });

  it('refuses an observation its observant made on the proposition at the same time', async () => {
    prisma.observation.create.mockRejectedValue(UNIQUE_VIOLATION);
    const observation = Observation.create({
      ...CREATION,
      proposition: { id: 'proposition-1', observations: [] },
    });

    await expect(persist(observation)).rejects.toBeInstanceOf(ObservationAlreadyExist);
  });

  it('refuses observations on several propositions when their observant made one of them at the same time', async () => {
    prisma.observation.createMany.mockRejectedValue(UNIQUE_VIOLATION);
    const observations = Observation.createOnEach({
      ...CREATION,
      propositions: [
        { id: 'proposition-1', observations: [] },
        { id: 'proposition-2', observations: [] },
      ],
    });

    await expect(persistAll(observations)).rejects.toBeInstanceOf(ObservationAlreadyExist);
  });
});
