import { Module } from '@nestjs/common';

import { ApiClientsModule } from '../api-clients';

import { AppelsACandidaturesController } from './appels-a-candidatures.controller';
import { AppelsACandidaturesPublicController } from './appels-a-candidatures.public.controller';
import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import { CandidaturesPublicController } from './candidatures.public.controller';
import { AppelACandidaturesAttachmentsRepository } from './infrastructure/appel-a-candidatures-attachments.repository';
import { AppelACandidaturesDocumentRepository } from './infrastructure/appel-a-candidatures-document.repository';
import { AppelACandidaturesRepository } from './infrastructure/appel-a-candidatures.repository';
import { CandidatureAttachmentRepository } from './infrastructure/candidature-attachment.repository';
import { CandidatureSgCommentRepository } from './infrastructure/candidature-sg-comment.repository';
import { CandidatureRepository } from './infrastructure/candidature.repository';
import { AppelACandidaturesDocumentHtmlFinder } from './infrastructure/finders/appel-a-candidatures-document-html.finder';
import { AppelForCandidatesFinder } from './infrastructure/finders/appel-for-candidates.finder';
import { JuridictionCandidaturesFinder } from './infrastructure/finders/juridiction-candidatures.finder';
import { KnownJuridictionFinder } from './infrastructure/finders/known-juridiction.finder';
import { LoggedAppelsFinder } from './infrastructure/finders/logged-appels.finder';
import { MagistratCurrentPosteFinder } from './infrastructure/finders/magistrat-current-poste.finder';
import { VivierFinder } from './infrastructure/finders/vivier.finder';
import { PostesProfiles } from './infrastructure/postes-profiles';
import { FindAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-appel-a-candidatures-document.query';
import { FindAppelACandidaturesFormQuery } from './infrastructure/queries/find-appel-a-candidatures-form.query';
import { FindAppelACandidaturesQuery } from './infrastructure/queries/find-appel-a-candidatures.query';
import { FindCandidatureAttachmentQuery } from './infrastructure/queries/find-candidature-attachment.query';
import { FindCandidatureQuery } from './infrastructure/queries/find-candidature.query';
import { FindPublishedAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-published-appel-a-candidatures-document.query';
import { ListAppelACandidaturesAttachmentsQuery } from './infrastructure/queries/list-appel-a-candidatures-attachments.query';
import { ListAppelACandidaturesPostesQuery } from './infrastructure/queries/list-appel-a-candidatures-postes.query';
import { ListAppelsACandidaturesQuery } from './infrastructure/queries/list-appels-a-candidatures.query';
import { ListCandidaturesAsExcelQuery } from './infrastructure/queries/list-candidatures-as-excel.query';
import { ListCandidaturesQuery } from './infrastructure/queries/list-candidatures.query';
import { ListPublishedAppelsACandidaturesQuery } from './infrastructure/queries/list-published-appels-a-candidatures.query';
import { ListVivierAsExcelQuery } from './infrastructure/queries/list-vivier-as-excel.query';
import { ListVivierQuery } from './infrastructure/queries/list-vivier.query';
import { OpenAppelACandidaturesAttachmentQuery } from './infrastructure/queries/open-appel-a-candidatures-attachment.query';
import { ValidateAppelACandidaturesDocumentUseCase } from './infrastructure/use-cases/validate-appel-a-candidatures-document.use-case';

@Module({
  controllers: [
    AppelsACandidaturesController,
    AppelsACandidaturesPublicController,
    CandidaturesPublicController,
  ],
  exports: [AppelsACandidaturesService],
  imports: [ApiClientsModule],
  providers: [
    CandidatureAttachmentRepository,
    CandidatureSgCommentRepository,
    CandidatureRepository,
    AppelACandidaturesAttachmentsRepository,
    AppelACandidaturesDocumentHtmlFinder,
    AppelACandidaturesDocumentRepository,
    AppelACandidaturesRepository,
    AppelForCandidatesFinder,
    AppelsACandidaturesService,
    JuridictionCandidaturesFinder,
    FindCandidatureAttachmentQuery,
    FindCandidatureQuery,
    FindAppelACandidaturesDocumentQuery,
    FindAppelACandidaturesFormQuery,
    FindAppelACandidaturesQuery,
    FindPublishedAppelACandidaturesDocumentQuery,
    KnownJuridictionFinder,
    ListCandidaturesAsExcelQuery,
    ListCandidaturesQuery,
    ListAppelACandidaturesAttachmentsQuery,
    ListAppelACandidaturesPostesQuery,
    ListAppelsACandidaturesQuery,
    ListPublishedAppelsACandidaturesQuery,
    ListVivierAsExcelQuery,
    ListVivierQuery,
    LoggedAppelsFinder,
    MagistratCurrentPosteFinder,
    OpenAppelACandidaturesAttachmentQuery,
    VivierFinder,
    PostesProfiles,
    ValidateAppelACandidaturesDocumentUseCase,
  ],
})
export class AppelsACandidaturesModule {}
