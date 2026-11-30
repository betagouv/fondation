import { forwardRef, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { TransparenceModule } from '../session/transparence/transparence.module';

import { ActionLogController } from './action-log.controller';
import { ActionLogService } from './action-log.service';
import { ActionLogInterceptor } from './infrastructure/action-log.interceptor';
import { ActionLogRepository } from './infrastructure/action-log.repository';
import { ListActionLogFiltersQuery } from './infrastructure/queries/list-action-log-filters.query';
import { ListActionLogsQuery } from './infrastructure/queries/list-action-logs.query';

@Module({
  controllers: [ActionLogController],
  imports: [forwardRef(() => TransparenceModule)],
  providers: [
    ActionLogRepository,
    ActionLogService,
    ListActionLogFiltersQuery,
    ListActionLogsQuery,
    { provide: APP_INTERCEPTOR, useClass: ActionLogInterceptor },
  ],
})
export class ActionLogModule {}
