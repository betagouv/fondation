// oxlint-disable typescript/unbound-method
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { firstValueFrom, of } from 'rxjs';
import { mock } from 'vitest-mock-extended';

import { Clock } from '../../framework/clock';
import { LogAction } from '../log-action.decorator';

import { ActionLogInterceptor } from './action-log.interceptor';
import { ActionLogRepository } from './action-log.repository';

vi.mock('@sentry/node', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/node')>()),
  captureException: vi.fn(),
}));

class SessionController {
  @LogAction('SESSION_VALIDATED')
  validateSession(): void {}

  detailSession(): void {}
}

const AT = new Date('2026-11-30T09:00:00Z');

const SOPHIE = {
  id: 'sophie',
  isAdmin: false,
  role: 'MEMBRE_DU_SIEGE',
  sessionId: 'auth-session-1',
  type: 'human',
} as const;

function contextOf(
  user: Express.Request['user'],
  route: () => void = SessionController.prototype.validateSession,
): ExecutionContext {
  const request = { method: 'POST', params: { sessionId: 'session-1' }, user };

  return {
    getHandler: () => route,
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const handler: CallHandler = { handle: () => of('body') };

describe('ActionLogInterceptor', () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear();
  });

  it('logs nothing on a route without @LogAction', async () => {
    const repository = mock<ActionLogRepository>();
    const interceptor = new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository);

    await firstValueFrom(
      interceptor.intercept(contextOf(SOPHIE, SessionController.prototype.detailSession), handler),
    );

    expect(repository.record).not.toHaveBeenCalled();
  });

  it('logs nothing when no person acted, and tells Sentry', async () => {
    const repository = mock<ActionLogRepository>();
    const interceptor = new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository);

    await firstValueFrom(interceptor.intercept(contextOf({ token: 'token', type: 'machine' }), handler));

    expect(repository.record).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledOnce();
  });

  it('tells who acted in the place of another person', async () => {
    const repository = mock<ActionLogRepository>();
    const interceptor = new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository);
    const user = { ...SOPHIE, impersonation: { id: 'impersonation-1', impersonatorId: 'jean' } };

    await firstValueFrom(interceptor.intercept(contextOf(user), handler));

    expect(repository.record).toHaveBeenCalledExactlyOnceWith({
      at: AT,
      impersonatorId: 'jean',
      lines: [{ action: 'SESSION_VALIDATED', target: { sessionId: 'session-1', type: 'SESSION' } }],
      userId: 'sophie',
    });
  });

  it('keeps the response of the action when its line cannot be written', async () => {
    const repository = mock<ActionLogRepository>();
    repository.record.mockRejectedValue(new Error('database down'));
    const interceptor = new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository);

    await expect(firstValueFrom(interceptor.intercept(contextOf(SOPHIE), handler))).resolves.toBe('body');
  });
});
