import { Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/node';

import { Clock } from '../framework/clock';

import { ActionLogRepository } from './infrastructure/action-log.repository';

/**
 * The write side of the action log, for the modules it logs the actions of without a route: kept apart from
 * `ActionLogService`, whose reads load the modules they label, the authentication included (see the ADR of the action
 * log)
 */
@Injectable()
export class ActionLogWriter {
  private readonly logger = new Logger(ActionLogWriter.name);

  constructor(
    private readonly clock: Clock,
    private readonly repository: ActionLogRepository,
  ) {}

  /**
   * @internal the only line written outside of the interceptor: the login route has no person yet, and OpenID answers
   * by a redirection. Called once the session is committed, outside of any transaction, it never keeps the person from
   * logging in: a line it fails to write goes to Sentry
   */
  async internalRecordLogin(command: { userId: string }): Promise<void> {
    try {
      await this.repository.record([
        {
          action: 'LOGGED_IN',
          at: this.clock.now(),
          impersonatorId: null,
          target: { type: 'USER', userId: command.userId },
          userId: command.userId,
        },
      ]);
    } catch (error) {
      this.logger.error(error);
      Sentry.captureException(error);
    }
  }
}
