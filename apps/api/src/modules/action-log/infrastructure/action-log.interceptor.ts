import {
  type CallHandler,
  type ExecutionContext,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Request as ExpressRequest } from 'express';
import { from, mergeMap, type Observable } from 'rxjs';

import { DocsService } from '../../docs/docs.service';
import { Clock } from '../../framework/clock';
import { RapportService } from '../../rapport/rapport.service';
import { actorsOf } from '../domain/action-line';
import { isWithoutSession } from '../domain/action-target';
import type { ActionTarget, RoutedTarget } from '../domain/action-target';
import type { LoggedAction } from '../domain/logged-action';
import { type DeclaredAction, loggedActionsOf } from '../log-action.decorator';

import { ActionLogRepository } from './action-log.repository';

type RoutedLine = { action: LoggedAction; target: ActionTarget };

/** Inert on the routes without `@LogAction` */
@Injectable()
export class ActionLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ActionLogInterceptor.name);

  constructor(
    private readonly clock: Clock,
    private readonly repository: ActionLogRepository,
    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
    @Inject(forwardRef(() => RapportService))
    private readonly rapports: RapportService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const declared = loggedActionsOf(context.getHandler());
    if (context.getType() !== 'http' || declared.length === 0) return next.handle();

    const request = context.switchToHttp().getRequest<ExpressRequest>();
    // a target the route removes is gone once it succeeded; failing to read it is told only if the route succeeds,
    // since a target missing before it makes it fail anyway
    const removed = this.linesOf(
      declared.filter(({ removesTarget }) => removesTarget),
      request,
      undefined,
    ).then(
      (lines) => () => lines,
      (error: unknown) => () => {
        throw error;
      },
    );

    // Awaited before answering: a line written after the response would be lost when a container stops
    return from(removed).pipe(
      mergeMap((removedLines) =>
        next.handle().pipe(
          mergeMap(async (body: unknown) => {
            await this.record(request, async () => [
              ...removedLines(),
              ...(await this.linesOf(
                declared.filter(({ removesTarget }) => !removesTarget),
                request,
                body,
              )),
            ]);
            return body;
          }),
        ),
      ),
    );
  }

  /** The log never keeps an action from succeeding: a line it fails to write goes to Sentry */
  private async record(request: ExpressRequest, linesOf: () => Promise<RoutedLine[]>): Promise<void> {
    try {
      const { user } = request;
      if (user?.type !== 'human')
        throw new Error(`${request.method} ${request.route?.path} logs an action without a person`);

      const at = this.clock.now();
      const person = { id: user.id, impersonatorId: user.impersonation?.impersonatorId ?? null };
      const lines = await linesOf();
      if (lines.length === 0) return;

      await this.repository.record(
        lines.map(({ action, target }) => ({ ...actorsOf(action, person), action, at, target })),
      );
    } catch (error) {
      this.logger.error(error);
      Sentry.captureException(error);
    }
  }

  private async linesOf(
    declared: readonly DeclaredAction[],
    request: ExpressRequest,
    body: unknown,
  ): Promise<RoutedLine[]> {
    const routed = declared.flatMap(({ action, targets }) =>
      targets(request, body).map((target) => ({ action, target })),
    );
    const targets = await this.withSessions(routed.map(({ target }) => target));

    return routed.map(({ action }, index) => ({ action, target: targets[index]! }));
  }

  /**
   * The routes of an ordre du jour, a procès-verbal or a rapport name it only: its line keeps its session, and the
   * nomination file of a rapport
   */
  private async withSessions(targets: readonly RoutedTarget[]): Promise<ActionTarget[]> {
    const withoutSession = targets.filter(isWithoutSession);
    if (withoutSession.length === 0) return targets as ActionTarget[];

    const idsOf = (type: 'ORDRE_DU_JOUR' | 'PROCES_VERBAL' | 'RAPPORT') =>
      withoutSession.flatMap((target) =>
        target.type !== type ? [] : target.type === 'RAPPORT' ? [target.rapportId] : [target.documentId],
      );
    const ordreDuJourIds = idsOf('ORDRE_DU_JOUR');
    const procesVerbalIds = idsOf('PROCES_VERBAL');
    const rapportIds = idsOf('RAPPORT');
    const sessions =
      ordreDuJourIds.length + procesVerbalIds.length > 0
        ? await this.docs.internalFindDocumentSessions({ ordreDuJourIds, procesVerbalIds })
        : new Map<string, string>();
    const rapports =
      rapportIds.length > 0 ? await this.rapports.internalFindRapportOwners({ rapportIds }) : new Map();

    return targets.map((target) => {
      if (!isWithoutSession(target)) return target;

      if (target.type === 'RAPPORT') {
        const owners = rapports.get(target.rapportId);
        if (!owners) throw new Error(`The rapport ${target.rapportId} has no session`);
        return { ...target, ...owners };
      }

      const sessionId = sessions.get(target.documentId);
      if (!sessionId) throw new Error(`The ${target.type} ${target.documentId} has no session`);
      return { ...target, sessionId };
    });
  }
}
