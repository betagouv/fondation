import { Module } from '@nestjs/common';

import { ApiClientsModule } from '../api-clients';

import { ApplicationsPublicController } from './applications.public.controller';
import { CallsForApplicationsController } from './calls-for-applications.controller';
import { CallsForApplicationsPublicController } from './calls-for-applications.public.controller';
import { CallsForApplicationsService } from './calls-for-applications.service';
import { ApplicationAttachmentRepository } from './infrastructure/application-attachment.repository';
import { ApplicationRepository } from './infrastructure/application.repository';
import { CallForApplicationsAttachmentsRepository } from './infrastructure/call-for-applications-attachments.repository';
import { CallForApplicationsDocumentRepository } from './infrastructure/call-for-applications-document.repository';
import { CallForApplicationsRepository } from './infrastructure/call-for-applications.repository';
import { CallForApplicationsDocumentHtmlFinder } from './infrastructure/finders/call-for-applications-document-html.finder';
import { CallForCandidatesFinder } from './infrastructure/finders/call-for-candidates.finder';
import { CourtApplicationsFinder } from './infrastructure/finders/court-applications.finder';
import { KnownCourtFinder } from './infrastructure/finders/known-court.finder';
import { LoggedCallsFinder } from './infrastructure/finders/logged-calls.finder';
import { MagistratCurrentPositionFinder } from './infrastructure/finders/magistrat-current-position.finder';
import { PoolApplicationsFinder } from './infrastructure/finders/pool-applications.finder';
import { ProfiledPosts } from './infrastructure/profiled-posts';
import { FindApplicationAttachmentQuery } from './infrastructure/queries/find-application-attachment.query';
import { FindApplicationQuery } from './infrastructure/queries/find-application.query';
import { FindCallForApplicationsDocumentQuery } from './infrastructure/queries/find-call-for-applications-document.query';
import { FindCallForApplicationsFormQuery } from './infrastructure/queries/find-call-for-applications-form.query';
import { FindCallForApplicationsQuery } from './infrastructure/queries/find-call-for-applications.query';
import { FindPublishedCallForApplicationsDocumentQuery } from './infrastructure/queries/find-published-call-for-applications-document.query';
import { ListApplicationsAsExcelQuery } from './infrastructure/queries/list-applications-as-excel.query';
import { ListApplicationsQuery } from './infrastructure/queries/list-applications.query';
import { ListCallForApplicationsAttachmentsQuery } from './infrastructure/queries/list-call-for-applications-attachments.query';
import { ListCallForApplicationsPostsQuery } from './infrastructure/queries/list-call-for-applications-posts.query';
import { ListCallsForApplicationsQuery } from './infrastructure/queries/list-calls-for-applications.query';
import { ListPoolApplicationsAsExcelQuery } from './infrastructure/queries/list-pool-applications-as-excel.query';
import { ListPoolApplicationsQuery } from './infrastructure/queries/list-pool-applications.query';
import { ListPublishedCallsForApplicationsQuery } from './infrastructure/queries/list-published-calls-for-applications.query';
import { OpenCallForApplicationsAttachmentQuery } from './infrastructure/queries/open-call-for-applications-attachment.query';
import { ValidateCallForApplicationsDocumentUseCase } from './infrastructure/use-cases/validate-call-for-applications-document.use-case';

@Module({
  controllers: [
    ApplicationsPublicController,
    CallsForApplicationsController,
    CallsForApplicationsPublicController,
  ],
  exports: [CallsForApplicationsService],
  imports: [ApiClientsModule],
  providers: [
    ApplicationAttachmentRepository,
    ApplicationRepository,
    CallForApplicationsAttachmentsRepository,
    CallForApplicationsDocumentHtmlFinder,
    CallForApplicationsDocumentRepository,
    CallForApplicationsRepository,
    CallForCandidatesFinder,
    CallsForApplicationsService,
    CourtApplicationsFinder,
    FindApplicationAttachmentQuery,
    FindApplicationQuery,
    FindCallForApplicationsDocumentQuery,
    FindCallForApplicationsFormQuery,
    FindCallForApplicationsQuery,
    FindPublishedCallForApplicationsDocumentQuery,
    KnownCourtFinder,
    ListApplicationsAsExcelQuery,
    ListApplicationsQuery,
    ListCallForApplicationsAttachmentsQuery,
    ListCallForApplicationsPostsQuery,
    ListCallsForApplicationsQuery,
    ListPoolApplicationsAsExcelQuery,
    ListPoolApplicationsQuery,
    ListPublishedCallsForApplicationsQuery,
    LoggedCallsFinder,
    MagistratCurrentPositionFinder,
    OpenCallForApplicationsAttachmentQuery,
    PoolApplicationsFinder,
    ProfiledPosts,
    ValidateCallForApplicationsDocumentUseCase,
  ],
})
export class CallsForApplicationsModule {}
