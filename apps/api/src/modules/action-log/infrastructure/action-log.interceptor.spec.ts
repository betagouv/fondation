// oxlint-disable typescript/unbound-method
import { type CallHandler, type ExecutionContext, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { firstValueFrom, of, throwError } from 'rxjs';
import { mock } from 'vitest-mock-extended';

import { DocsService } from '../../docs/docs.service';
import { Clock } from '../../framework/clock';
import { RapportService } from '../../rapport/rapport.service';
import { documentOfRoute, impersonatedAccount, LogAction, rapportOfRoute } from '../log-action.decorator';

import { ActionLogInterceptor } from './action-log.interceptor';
import { ActionLogRepository } from './action-log.repository';

vi.mock('@sentry/node', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/node')>()),
  captureException: vi.fn(),
}));

class SessionController {
  @LogAction('SESSION_VALIDATED')
  validateSession(): void {}

  @LogAction('DOCUMENT_VALIDATED', documentOfRoute('ORDRE_DU_JOUR', 'ordreDuJourId'))
  validateOrdreDuJour(): void {}

  @LogAction('DOCUMENT_DELETED', documentOfRoute('ORDRE_DU_JOUR', 'ordreDuJourId'), { removesTarget: true })
  deleteOrdreDuJour(): void {}

  detailSession(): void {}

  @LogAction('RAPPORT_STATUS_DEFINED', rapportOfRoute)
  updateRapport(): void {}

  @LogAction('IMPERSONATION_ENDED', impersonatedAccount)
  logout(): void {}
}

const AT = new Date('2026-11-30T09:00:00Z');

const SECRETARIAT_GENERAL = {
  id: 'sophie',
  isAdmin: false,
  role: 'SECRETARIAT_GENERAL',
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

const IMPERSONATED = {
  ...SECRETARIAT_GENERAL,
  impersonation: { id: 'impersonation-1', impersonatorId: 'jean' },
};

function interceptorOf(
  repository: ActionLogRepository,
  docs = mock<DocsService>(),
  rapports = mock<RapportService>(),
): ActionLogInterceptor {
  return new ActionLogInterceptor(mock<Clock>({ now: () => AT }), repository, docs, rapports);
}

describe('ActionLogInterceptor', () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear();
  });

  it('logs nothing on a route without @LogAction', async () => {
    const repository = mock<ActionLogRepository>();

    await firstValueFrom(
      interceptorOf(repository).intercept(
        contextOf(SECRETARIAT_GENERAL, { handler: SessionController.prototype.detailSession, params: {} }),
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

    await firstValueFrom(interceptorOf(repository).intercept(contextOf(IMPERSONATED), handler));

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

  it('tells the end of a connection as another person as the action of the administrator', async () => {
    const repository = mock<ActionLogRepository>();

    await firstValueFrom(
      interceptorOf(repository).intercept(
        contextOf(IMPERSONATED, { handler: SessionController.prototype.logout, params: {} }),
        handler,
      ),
    );

    expect(repository.record).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({
        impersonatorId: null,
        target: { type: 'USER', userId: 'sophie' },
        userId: 'jean',
      }),
    ]);
  });

  describe('of a rapport', () => {
    const updateRapport = {
      handler: SessionController.prototype.updateRapport,
      params: { rapportId: 'rapport-1' },
    };

    it('keeps the proposition and the session of the rapport the route names', async () => {
      const repository = mock<ActionLogRepository>();
      const rapports = mock<RapportService>();
      rapports.internalFindRapportOwners.mockResolvedValue(
        new Map([['rapport-1', { propositionId: 'proposition-1', sessionId: 'session-1' }]]),
      );

      await firstValueFrom(
        interceptorOf(repository, mock<DocsService>(), rapports).intercept(
          contextOf(SECRETARIAT_GENERAL, updateRapport),
          handler,
        ),
      );

      expect(repository.record).toHaveBeenCalledExactlyOnceWith([
        expect.objectContaining({
          target: {
            propositionId: 'proposition-1',
            rapportId: 'rapport-1',
            sessionId: 'session-1',
            type: 'RAPPORT',
          },
        }),
      ]);
    });

    it('writes no line for a rapport whose session cannot be found, and keeps the response', async () => {
      const repository = mock<ActionLogRepository>();
      const rapports = mock<RapportService>();
      rapports.internalFindRapportOwners.mockResolvedValue(new Map());

      const response = firstValueFrom(
        interceptorOf(repository, mock<DocsService>(), rapports).intercept(
          contextOf(SECRETARIAT_GENERAL, updateRapport),
          handler,
        ),
      );

      await expect(response).resolves.toBe('body');
      expect(repository.record).not.toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalledOnce();
    });
  });

  // the routes of an ordre du jour do not name its session, which the filter of the log needs
  it('keeps the session of the document the route names', async () => {
    const repository = mock<ActionLogRepository>();
    const docs = mock<DocsService>();
    docs.internalFindDocumentSessions.mockResolvedValue(new Map([['ordreDuJour-1', 'session-1']]));

    await firstValueFrom(
      interceptorOf(repository, docs).intercept(
        contextOf(SECRETARIAT_GENERAL, {
          handler: SessionController.prototype.validateOrdreDuJour,
          params: { ordreDuJourId: 'ordreDuJour-1' },
        }),
        handler,
      ),
    );

    expect(repository.record).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({
        target: { documentId: 'ordreDuJour-1', sessionId: 'session-1', type: 'ORDRE_DU_JOUR' },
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
        contextOf(SECRETARIAT_GENERAL, {
          handler: SessionController.prototype.validateOrdreDuJour,
          params: { ordreDuJourId: 'ordreDuJour-1' },
        }),
        handler,
      ),
    );

    await expect(response).resolves.toBe('body');
    expect(repository.record).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledOnce();
  });

  describe('of a route removing its target', () => {
    const deleteOrdreDuJour = {
      handler: SessionController.prototype.deleteOrdreDuJour,
      params: { ordreDuJourId: 'ordreDuJour-1' },
    };

    it('reads the session of the document before the route deletes it', async () => {
      const repository = mock<ActionLogRepository>();
      const docs = mock<DocsService>();
      let deleted = false;
      docs.internalFindDocumentSessions.mockImplementation(() =>
        Promise.resolve(new Map(deleted ? [] : [['ordreDuJour-1', 'session-1']])),
      );
      const deleting: CallHandler = {
        handle: () => {
          deleted = true;
          return of(undefined);
        },
      };

      await firstValueFrom(
        interceptorOf(repository, docs).intercept(
          contextOf(SECRETARIAT_GENERAL, deleteOrdreDuJour),
          deleting,
        ),
      );

      expect(repository.record).toHaveBeenCalledExactlyOnceWith([
        expect.objectContaining({
          action: 'DOCUMENT_DELETED',
          target: { documentId: 'ordreDuJour-1', sessionId: 'session-1', type: 'ORDRE_DU_JOUR' },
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
          contextOf(SECRETARIAT_GENERAL, deleteOrdreDuJour),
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
      firstValueFrom(interceptorOf(repository).intercept(contextOf(SECRETARIAT_GENERAL), handler)),
    ).resolves.toBe('body');
  });
});
