import { forwardRef, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { AppelsACandidaturesModule } from '../appels-a-candidatures/appels-a-candidatures.module';
import { DocsModule } from '../docs/docs.module';
import { ObservationModule } from '../observation/observation.module';
import { RapportModule } from '../rapport/rapport.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { ActionLogWriterModule } from './action-log-writer.module';
import { ActionLogController } from './action-log.controller';
import { ActionLogService } from './action-log.service';
import { ActionLogInterceptor } from './infrastructure/action-log.interceptor';
import { ActionLogRepository } from './infrastructure/action-log.repository';
import { ListActionLogFiltersQuery } from './infrastructure/queries/list-action-log-filters.query';
import { ListActionLogsQuery } from './infrastructure/queries/list-action-logs.query';

@Module({
  controllers: [ActionLogController],
  imports: [
    ActionLogWriterModule,
    AppelsACandidaturesModule,
    forwardRef(() => DocsModule),
    forwardRef(() => ObservationModule),
    forwardRef(() => RapportModule),
    forwardRef(() => TransparenceModule),
  ],
  providers: [
    ActionLogRepository,
    ActionLogService,
    ListActionLogFiltersQuery,
    ListActionLogsQuery,
    { provide: APP_INTERCEPTOR, useClass: ActionLogInterceptor },
  ],
})
export class ActionLogModule {}
