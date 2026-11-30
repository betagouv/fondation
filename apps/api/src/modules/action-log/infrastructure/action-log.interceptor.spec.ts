// oxlint-disable typescript/unbound-method
import { type CallHandler, type ExecutionContext, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { firstValueFrom, of, throwError } from 'rxjs';
import { mock } from 'vitest-mock-extended';

import { DocsService } from '../../docs/docs.service';
import { Clock } from '../../framework/clock';
import { documentOfRoute, LogAction } from '../log-action.decorator';

import { ActionLogInterceptor } from './action-log.interceptor';
import { ActionLogRepository } from './action-log.repository';

vi.mock('@sentry/node', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/node')>()),
  captureException: vi.fn(),
}));

class SessionController {
  @LogAction('SESSION_VALIDATED')
  validateSession(): void {}

  @LogAction('DOCUMENT_VALIDATED', documentOfRoute('AGENDA', 'agendaId'))
  validateAgenda(): void {}

  @LogAction('DOCUMENT_DELETED', documentOfRoute('AGENDA', 'agendaId'), { removesTarget: true })
  deleteAgenda(): void {}

  detailSession(): void {}
}

const AT = new Date('2026-11-30T09:00:00Z');

const SECRETARY = {
  id: 'sophie',
  isAdmin: false,
  role: 'ADJOINT_SECRETAIRE_GENERAL',
  sessionId: 'auth-session-1',
  type: 'human',
} as const;

function contextOf(
  user: Express.Request['user'],
  route: { handler: () => void; params: Record<string, string> } = {
    handler: SessionController.prototype.validateSession,
    params: { sessionId: 'session-1' },
  },
): ExecutionContext {
  const request = { method: 'POST', params: route.params, user };

  return {
    getHandler: () => route.handler,
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const handler: CallHandler = { handle: () => of('body') };

function interceptorOf(repository: ActionLogRepository, docs = mock<DocsService>()): ActionLogInterceptor {
  return new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository, docs);
}

describe('ActionLogInterceptor', () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear();
  });

  it('logs nothing on a route without @LogAction', async () => {
    const repository = mock<ActionLogRepository>();

    await firstValueFrom(
      interceptorOf(repository).intercept(
        contextOf(SECRETARY, { handler: SessionController.prototype.detailSession, params: {} }),
        handler,
      ),
    );

    expect(repository.record).not.toHaveBeenCalled();
  });

  it('logs nothing when no person acted, and tells Sentry', async () => {
    const repository = mock<ActionLogRepository>();

    await firstValueFrom(
      interceptorOf(repository).intercept(contextOf({ token: 'token', type: 'machine' }), handler),
    );

    expect(repository.record).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledOnce();
  });

  it('tells who acted in the place of another person', async () => {
    const repository = mock<ActionLogRepository>();
    const user = { ...SECRETARY, impersonation: { id: 'impersonation-1', impersonatorId: 'jean' } };

    await firstValueFrom(interceptorOf(repository).intercept(contextOf(user), handler));

    expect(repository.record).toHaveBeenCalledExactlyOnceWith([
      {
        action: 'SESSION_VALIDATED',
        at: AT,
        impersonatorId: 'jean',
        target: { sessionId: 'session-1', type: 'SESSION' },
        userId: 'sophie',
      },
    ]);
  });

  // the routes of an agenda do not name its session, which the filter of the log needs
  it('keeps the session of the document the route names', async () => {
    const repository = mock<ActionLogRepository>();
    const docs = mock<DocsService>();
    docs.internalFindDocumentSessions.mockResolvedValue(new Map([['agenda-1', 'session-1']]));

    await firstValueFrom(
      interceptorOf(repository, docs).intercept(
        contextOf(SECRETARY, {
          handler: SessionController.prototype.validateAgenda,
          params: { agendaId: 'agenda-1' },
        }),
        handler,
      ),
    );

    expect(repository.record).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({
        target: { documentId: 'agenda-1', sessionId: 'session-1', type: 'AGENDA' },
      }),
    ]);
  });

  // a line without its session would escape the filter of the log: it goes to Sentry instead
  it('writes no line for a document whose session cannot be found, and keeps the response', async () => {
    const repository = mock<ActionLogRepository>();
    const docs = mock<DocsService>();
    docs.internalFindDocumentSessions.mockResolvedValue(new Map());

    const response = firstValueFrom(
      interceptorOf(repository, docs).intercept(
        contextOf(SECRETARY, {
          handler: SessionController.prototype.validateAgenda,
          params: { agendaId: 'agenda-1' },
        }),
        handler,
      ),
    );

    await expect(response).resolves.toBe('body');
    expect(repository.record).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledOnce();
  });

  describe('of a route removing its target', () => {
    const deleteAgenda = {
      handler: SessionController.prototype.deleteAgenda,
      params: { agendaId: 'agenda-1' },
    };

    it('reads the session of the document before the route deletes it', async () => {
      const repository = mock<ActionLogRepository>();
      const docs = mock<DocsService>();
      let deleted = false;
      docs.internalFindDocumentSessions.mockImplementation(() =>
        Promise.resolve(new Map(deleted ? [] : [['agenda-1', 'session-1']])),
      );
      const deleting: CallHandler = {
        handle: () => {
          deleted = true;
          return of(undefined);
        },
      };

      await firstValueFrom(
        interceptorOf(repository, docs).intercept(contextOf(SECRETARY, deleteAgenda), deleting),
      );

      expect(repository.record).toHaveBeenCalledExactlyOnceWith([
        expect.objectContaining({
          action: 'DOCUMENT_DELETED',
          target: { documentId: 'agenda-1', sessionId: 'session-1', type: 'AGENDA' },
        }),
      ]);
    });

    // the route answers 404 on a document already gone: the log has nothing to tell
    it('tells Sentry nothing when the route fails', async () => {
      const docs = mock<DocsService>();
      docs.internalFindDocumentSessions.mockResolvedValue(new Map());
      const failing: CallHandler = { handle: () => throwError(() => new NotFoundException()) };

      const response = firstValueFrom(
        interceptorOf(mock<ActionLogRepository>(), docs).intercept(
          contextOf(SECRETARY, deleteAgenda),
          failing,
        ),
      );

      await expect(response).rejects.toThrow(NotFoundException);
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });

  it('keeps the response of the action when its line cannot be written', async () => {
    const repository = mock<ActionLogRepository>();
    repository.record.mockRejectedValue(new Error('database down'));

    await expect(
      firstValueFrom(interceptorOf(repository).intercept(contextOf(SECRETARY), handler)),
    ).resolves.toBe('body');
  });
});
