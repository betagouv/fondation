import { Module } from '@nestjs/common';

import { ActionLogWriter } from './action-log.writer';
import { ActionLogRepository } from './infrastructure/action-log.repository';

/**
 * Imports no other module: the authentication imports it without loading what the log reads. Only the writer leaves
 * it, so that a line written from outside always goes through its guard
 */
@Module({
  exports: [ActionLogWriter],
  providers: [ActionLogRepository, ActionLogWriter],
})
export class ActionLogWriterModule {}
