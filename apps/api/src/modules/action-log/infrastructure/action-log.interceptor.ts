import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Request as ExpressRequest } from 'express';
import { mergeMap, type Observable } from 'rxjs';

import { Clock } from '../../framework/clock';
import { type DeclaredAction, loggedActionsOf } from '../log-action.decorator';

import { ActionLogRepository } from './action-log.repository';

/** Inert on the routes without `@LogAction` */
@Injectable()
export class ActionLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ActionLogInterceptor.name);

  constructor(
    private readonly clock: Clock,
    private readonly repository: ActionLogRepository,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const declared = loggedActionsOf(context.getHandler());
    if (context.getType() !== 'http' || declared.length === 0) return next.handle();

    const request = context.switchToHttp().getRequest<ExpressRequest>();
    // Awaited before answering: a line written after the response would be lost when a container stops
    return next.handle().pipe(
      mergeMap(async (body: unknown) => {
        await this.record(declared, request, body);
        return body;
      }),
    );
  }

  /** The log never keeps an action from succeeding: a line it fails to write goes to Sentry */
  private async record(
    declared: readonly DeclaredAction[],
    request: ExpressRequest,
    body: unknown,
  ): Promise<void> {
    try {
      const { user } = request;
      if (user?.type !== 'human')
        throw new Error(`${request.method} ${request.route?.path} logs an action without a person`);

      await this.repository.record({
        at: this.clock.now(),
        impersonatorId: user.impersonation?.impersonatorId ?? null,
        lines: declared.flatMap(({ action, targets }) =>
          targets(request, body).map((target) => ({ action, target })),
        ),
        userId: user.id,
      });
    } catch (error) {
      this.logger.error(error);
      Sentry.captureException(error);
    }
  }
}
