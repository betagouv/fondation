import { type Mock } from 'vitest';

import { transactionalTest } from '../../../framework/database/transactional-test';

import { MembreRapportStatesFinder } from './membre-rapport-states.finder';

describe('MembreRapportStatesFinder', () => {
  let find: (sessionIds: string[]) => Promise<unknown>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    rapport: { groupBy: Mock };
  };

  beforeEach(async () => {
    prisma = { $transaction: (fn) => fn(prisma), rapport: { groupBy: vi.fn() } };
    const { db, inTransaction } = await transactionalTest(prisma);
    const finder = new MembreRapportStatesFinder(db);

    find = (sessionIds) => inTransaction(() => finder.find({ rapporteurId: 'membre', sessionIds }));
  });

  it("counts the membre's rapports of each session by state", async () => {
    prisma.rapport.groupBy.mockResolvedValue([
      { _count: { _all: 2 }, sessionId: 'abc', state: 'NEW' },
      { _count: { _all: 1 }, sessionId: 'abc', state: 'SUPPORTED' },
      { _count: { _all: 3 }, sessionId: 'xyz', state: 'IN_PROGRESS' },
    ]);

    await expect(find(['abc', 'xyz'])).resolves.toEqual(
      new Map([
        ['abc', { IN_PROGRESS: 0, NEW: 2, READY_TO_SUPPORT: 0, SUPPORTED: 1 }],
        ['xyz', { IN_PROGRESS: 3, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 0 }],
      ]),
    );
  });

  it('only counts the rapports the membre still holds', async () => {
    prisma.rapport.groupBy.mockResolvedValue([]);

    await find(['abc']);

    expect(prisma.rapport.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isDeleted: false, rapporteurId: 'membre', sessionId: { in: ['abc'] } },
      }),
    );
  });
});
