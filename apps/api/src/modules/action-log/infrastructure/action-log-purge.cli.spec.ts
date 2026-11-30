// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import { ActionLogDelegate } from '../../../generated/prisma/models';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';

import { ActionLogPurgeCommand } from './action-log-purge.cli';

describe('ActionLogPurgeCommand', () => {
  it('deletes the lines older than a year', async () => {
    const tx: { actionLog: MockProxy<ActionLogDelegate> } = { actionLog: mock() };
    tx.actionLog.deleteMany.mockResolvedValue({ count: 3 } as never);
    // comparing the delegate to a deep partial of the Prisma client exhausts the compiler
    const db = mock<Db>({ tx: tx as never });
    const clock = mock<Clock>({ now: () => new Date('2026-11-30T03:00:00Z') });

    await new ActionLogPurgeCommand(clock, db).run();

    expect(tx.actionLog.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { at: { lt: new Date('2025-11-30T03:00:00Z') } },
    });
  });
});
