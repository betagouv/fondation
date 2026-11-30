// oxlint-disable typescript/unbound-method
import { mock } from 'vitest-mock-extended';

import { Clock } from '../framework/clock';

import { ActionLogWriter } from './action-log.writer';
import { ActionLogRepository } from './infrastructure/action-log.repository';

const AT = new Date('2026-11-30T09:00:00Z');

describe('ActionLogWriter', () => {
  it('tells a login on the account of the person', async () => {
    const repository = mock<ActionLogRepository>();

    await new ActionLogWriter(mock<Clock>({ now: () => AT }), repository).internalRecordLogin({
      userId: 'sophie',
    });

    expect(repository.record).toHaveBeenCalledExactlyOnceWith([
      {
        action: 'LOGGED_IN',
        at: AT,
        impersonatorId: null,
        target: { type: 'USER', userId: 'sophie' },
        userId: 'sophie',
      },
    ]);
  });

  it('keeps the login when its line cannot be written', async () => {
    const repository = mock<ActionLogRepository>();
    repository.record.mockRejectedValue(new Error('database down'));

    await expect(
      new ActionLogWriter(mock<Clock>({ now: () => AT }), repository).internalRecordLogin({
        userId: 'sophie',
      }),
    ).resolves.toBeUndefined();
  });
});
