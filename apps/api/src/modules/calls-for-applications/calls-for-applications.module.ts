import { Module } from '@nestjs/common';

import { ApiClientsModule } from '../api-clients';

import { CallsForApplicationsController } from './calls-for-applications.controller';
import { CallsForApplicationsPublicController } from './calls-for-applications.public.controller';
import { CallsForApplicationsService } from './calls-for-applications.service';
import { CallForApplicationsRepository } from './infrastructure/call-for-applications.repository';
import { KnownCourtFinder } from './infrastructure/finders/known-court.finder';
import { FindCallForApplicationsFormQuery } from './infrastructure/queries/find-call-for-applications-form.query';
import { FindCallForApplicationsQuery } from './infrastructure/queries/find-call-for-applications.query';
import { ListCallsForApplicationsQuery } from './infrastructure/queries/list-calls-for-applications.query';
import { ListPublishedCallsForApplicationsQuery } from './infrastructure/queries/list-published-calls-for-applications.query';

@Module({
  controllers: [CallsForApplicationsController, CallsForApplicationsPublicController],
  imports: [ApiClientsModule],
  providers: [
    CallForApplicationsRepository,
    CallsForApplicationsService,
    FindCallForApplicationsFormQuery,
    FindCallForApplicationsQuery,
    KnownCourtFinder,
    ListCallsForApplicationsQuery,
    ListPublishedCallsForApplicationsQuery,
  ],
})
export class CallsForApplicationsModule {}
