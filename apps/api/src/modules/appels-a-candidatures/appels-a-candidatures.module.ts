import { Module } from '@nestjs/common';

import { ApiClientsModule } from '../api-clients';

import { AppelsACandidaturesController } from './appels-a-candidatures.controller';
import { AppelsACandidaturesPublicController } from './appels-a-candidatures.public.controller';
import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import { ApplicationsPublicController } from './applications.public.controller';
import { AppelACandidaturesAttachmentsRepository } from './infrastructure/appel-a-candidatures-attachments.repository';
import { AppelACandidaturesDocumentRepository } from './infrastructure/appel-a-candidatures-document.repository';
import { AppelACandidaturesRepository } from './infrastructure/appel-a-candidatures.repository';
import { ApplicationAttachmentRepository } from './infrastructure/application-attachment.repository';
import { ApplicationRepository } from './infrastructure/application.repository';
import { AppelACandidaturesDocumentHtmlFinder } from './infrastructure/finders/appel-a-candidatures-document-html.finder';
import { AppelForCandidatesFinder } from './infrastructure/finders/appel-for-candidates.finder';
import { JuridictionApplicationsFinder } from './infrastructure/finders/juridiction-applications.finder';
import { KnownJuridictionFinder } from './infrastructure/finders/known-juridiction.finder';
import { LoggedAppelsFinder } from './infrastructure/finders/logged-appels.finder';
import { MagistratCurrentPositionFinder } from './infrastructure/finders/magistrat-current-position.finder';
import { VivierFinder } from './infrastructure/finders/vivier.finder';
import { ProfiledPosts } from './infrastructure/profiled-posts';
import { FindAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-appel-a-candidatures-document.query';
import { FindAppelACandidaturesFormQuery } from './infrastructure/queries/find-appel-a-candidatures-form.query';
import { FindAppelACandidaturesQuery } from './infrastructure/queries/find-appel-a-candidatures.query';
import { FindApplicationAttachmentQuery } from './infrastructure/queries/find-application-attachment.query';
import { FindApplicationQuery } from './infrastructure/queries/find-application.query';
import { FindPublishedAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-published-appel-a-candidatures-document.query';
import { ListAppelACandidaturesAttachmentsQuery } from './infrastructure/queries/list-appel-a-candidatures-attachments.query';
import { ListAppelACandidaturesPostsQuery } from './infrastructure/queries/list-appel-a-candidatures-posts.query';
import { ListAppelsACandidaturesQuery } from './infrastructure/queries/list-appels-a-candidatures.query';
import { ListApplicationsAsExcelQuery } from './infrastructure/queries/list-applications-as-excel.query';
import { ListApplicationsQuery } from './infrastructure/queries/list-applications.query';
import { ListPublishedAppelsACandidaturesQuery } from './infrastructure/queries/list-published-appels-a-candidatures.query';
import { ListVivierAsExcelQuery } from './infrastructure/queries/list-vivier-as-excel.query';
import { ListVivierQuery } from './infrastructure/queries/list-vivier.query';
import { OpenAppelACandidaturesAttachmentQuery } from './infrastructure/queries/open-appel-a-candidatures-attachment.query';
import { ValidateAppelACandidaturesDocumentUseCase } from './infrastructure/use-cases/validate-appel-a-candidatures-document.use-case';

@Module({
  controllers: [
    AppelsACandidaturesController,
    AppelsACandidaturesPublicController,
    ApplicationsPublicController,
  ],
  exports: [AppelsACandidaturesService],
  imports: [ApiClientsModule],
  providers: [
    ApplicationAttachmentRepository,
    ApplicationRepository,
    AppelACandidaturesAttachmentsRepository,
    AppelACandidaturesDocumentHtmlFinder,
    AppelACandidaturesDocumentRepository,
    AppelACandidaturesRepository,
    AppelForCandidatesFinder,
    AppelsACandidaturesService,
    JuridictionApplicationsFinder,
    FindApplicationAttachmentQuery,
    FindApplicationQuery,
    FindAppelACandidaturesDocumentQuery,
    FindAppelACandidaturesFormQuery,
    FindAppelACandidaturesQuery,
    FindPublishedAppelACandidaturesDocumentQuery,
    KnownJuridictionFinder,
    ListApplicationsAsExcelQuery,
    ListApplicationsQuery,
    ListAppelACandidaturesAttachmentsQuery,
    ListAppelACandidaturesPostsQuery,
    ListAppelsACandidaturesQuery,
    ListPublishedAppelsACandidaturesQuery,
    ListVivierAsExcelQuery,
    ListVivierQuery,
    LoggedAppelsFinder,
    MagistratCurrentPositionFinder,
    OpenAppelACandidaturesAttachmentQuery,
    VivierFinder,
    ProfiledPosts,
    ValidateAppelACandidaturesDocumentUseCase,
  ],
})
export class AppelsACandidaturesModule {}
