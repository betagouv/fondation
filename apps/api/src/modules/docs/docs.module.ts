import { forwardRef, Module } from '@nestjs/common';

import { MembresModule } from '../membres';
import { TransparenceModule } from '../session/transparence/transparence.module';
import { SimpleAuthModule } from '../simple-auth';

import { DocsService } from './docs.service';
import { DetailsNoticeDeRestitutionMetadataQuery } from './notice-de-restitution/infrastructure/queries/details-notice-de-restitution-metadata.query';
import { DetailsNoticeDeRestitutionPdfDocumentQuery } from './notice-de-restitution/infrastructure/queries/details-notice-de-restitution-pdf-document.query';
import { FindNoticeDeRestitutionDocumentPdfQuery } from './notice-de-restitution/infrastructure/queries/find-notice-de-restitution-document-pdf.query';
import { FindNoticeDeRestitutionDocumentQuery } from './notice-de-restitution/infrastructure/queries/find-notice-de-restitution-document.query';
import { ListNoticesDeRestitutionRestitueesQuery } from './notice-de-restitution/infrastructure/queries/list-notices-de-restitution-restituees.query';
import { ListNoticesDeRestitutionToRestituerQuery } from './notice-de-restitution/infrastructure/queries/list-notices-de-restitution-to-restituer.query';
import { NoticeDeRestitutionRepository } from './notice-de-restitution/infrastructure/repositories/notice-de-restitution.repository';
import { NoticeDeRestitutionRenderer } from './notice-de-restitution/infrastructure/services/renderers/notice-de-restitution.renderer';
import { InvalidateNoticeDeRestitutionUseCase } from './notice-de-restitution/infrastructure/use-cases/invalidate-notice-de-restitution.use-case';
import { ValidateNoticeDeRestitutionUseCase } from './notice-de-restitution/infrastructure/use-cases/validate-notice-de-restitution.use-case';
import { NoticesDeRestitutionController } from './notice-de-restitution/notices-de-restitution.controller';
import { NoticesDeRestitutionService } from './notice-de-restitution/notices-de-restitution.service';
import { OrdreDuJourRenderContextFinder } from './ordre-du-jour/infrastructure/finders/ordre-du-jour-render-context.finder';
import { OrdreDuJourVersionFinder } from './ordre-du-jour/infrastructure/finders/ordre-du-jour-version.finder';
import { DetailsOrdreDuJourDocumentBlocksQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-document-blocks.query';
import { DetailsOrdreDuJourFilesQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-files.query';
import { DetailsOrdreDuJourMetadataQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-metadata.query';
import { DetailsSessionOrdreDuJourQuery } from './ordre-du-jour/infrastructure/queries/details-session-ordre-du-jour.query';
import { FindOrdreDuJourDocumentPdfQuery } from './ordre-du-jour/infrastructure/queries/find-ordre-du-jour-document-pdf.query';
import { FindOrdreDuJourDocumentQuery } from './ordre-du-jour/infrastructure/queries/find-ordre-du-jour-document.query';
import { OrdreDuJourRepository } from './ordre-du-jour/infrastructure/repositories/ordre-du-jour.repository';
import { OrdreDuJourRenderer } from './ordre-du-jour/infrastructure/services/renderers/ordre-du-jour.renderer';
import { InvalidateOrdresDuJourUseCase } from './ordre-du-jour/infrastructure/use-cases/invalidate-ordre-du-jour.use-case';
import { OrdresDuJourController } from './ordre-du-jour/ordres-du-jour.controller';
import { OrdresDuJourService } from './ordre-du-jour/ordres-du-jour.service';
import { ProcesVerbalRenderContextFinder } from './proces-verbal/infrastructure/finders/proces-verbal-render-context.finder';
import { ProcesVerbalVersionFinder } from './proces-verbal/infrastructure/finders/proces-verbal-version.finder';
import { DetailsProcesVerbalDocumentQuery } from './proces-verbal/infrastructure/queries/details-proces-verbal-document.query';
import { DetailsProcesVerbalFileNoteQuery } from './proces-verbal/infrastructure/queries/details-proces-verbal-file-note.query';
import { DetailsProcesVerbalQuery } from './proces-verbal/infrastructure/queries/details-proces-verbal.query';
import { DetailsSessionProcesVerbalQuery } from './proces-verbal/infrastructure/queries/details-session-proces-verbal.query';
import { FindProcesVerbalDocumentPdfQuery } from './proces-verbal/infrastructure/queries/find-proces-verbal-document-pdf.query';
import { FindProcesVerbalDocumentQuery } from './proces-verbal/infrastructure/queries/find-proces-verbal-document.query';
import { ProcesVerbalRepository } from './proces-verbal/infrastructure/repositories/proces-verbal.repository';
import { ProcesVerbalRenderer } from './proces-verbal/infrastructure/services/renderers/proces-verbal.renderer';
import { InvalidateProcesVerbalUseCase } from './proces-verbal/infrastructure/use-cases/invalidate-proces-verbal.use-case';
import { ProcesVerbauxController } from './proces-verbal/proces-verbaux.controller';
import { ProcesVerbauxService } from './proces-verbal/proces-verbaux.service';
import { DocsController } from './shared/infrastructure/docs.controller';
import { ActedNominationFilesFinder } from './shared/infrastructure/finders/acted-nomination-files.finder';
import { DocsNominationFilesFinder } from './shared/infrastructure/finders/docs-nomination-files.finder';
import { LoggedDocumentsFinder } from './shared/infrastructure/finders/logged-documents.finder';
import { NominationFilesLinkedDocsFinder } from './shared/infrastructure/finders/nomination-files-linked-docs.finder';
import { OrdreDuJourFinder } from './shared/infrastructure/finders/ordre-du-jour.finder';
import { ReportedNominationFilesFinder } from './shared/infrastructure/finders/reported-nomination-files.finder';
import { FindRepresentantsDsjQuery } from './shared/infrastructure/queries/find-representants-dsj.query';
import { FindSessionDocsQuery } from './shared/infrastructure/queries/find-session-docs.query';
import { IsSessionReadyForDocGenerationQuery } from './shared/infrastructure/queries/is-session-ready-for-doc-generation.query';
import { ListSecretairesDeSeanceQuery } from './shared/infrastructure/queries/list-secretaires-de-seance.query';
import { InvalidateDocsUseCase } from './shared/infrastructure/use-cases/invalidate-docs.use-case';

@Module({
  imports: [SimpleAuthModule, forwardRef(() => TransparenceModule), MembresModule],
  controllers: [
    DocsController,
    OrdresDuJourController,
    ProcesVerbauxController,
    NoticesDeRestitutionController,
  ],
  providers: [
    OrdreDuJourFinder,
    OrdreDuJourRenderContextFinder,
    OrdreDuJourVersionFinder,
    OrdreDuJourRenderer,
    OrdreDuJourRepository,
    OrdresDuJourService,
    DetailsOrdreDuJourDocumentBlocksQuery,
    DetailsOrdreDuJourFilesQuery,
    DetailsOrdreDuJourMetadataQuery,
    DetailsProcesVerbalDocumentQuery,
    DetailsProcesVerbalFileNoteQuery,
    DetailsProcesVerbalQuery,
    DetailsNoticeDeRestitutionMetadataQuery,
    DetailsNoticeDeRestitutionPdfDocumentQuery,
    DetailsSessionOrdreDuJourQuery,
    DetailsSessionProcesVerbalQuery,
    DocsNominationFilesFinder,
    DocsService,
    FindOrdreDuJourDocumentPdfQuery,
    FindOrdreDuJourDocumentQuery,
    FindRepresentantsDsjQuery,
    FindProcesVerbalDocumentPdfQuery,
    FindProcesVerbalDocumentQuery,
    FindNoticeDeRestitutionDocumentPdfQuery,
    FindNoticeDeRestitutionDocumentQuery,
    FindSessionDocsQuery,
    InvalidateProcesVerbalUseCase,
    InvalidateNoticeDeRestitutionUseCase,
    ValidateNoticeDeRestitutionUseCase,
    ProcesVerbalVersionFinder,
    InvalidateOrdresDuJourUseCase,
    InvalidateDocsUseCase,
    IsSessionReadyForDocGenerationQuery,
    NoticeDeRestitutionRepository,
    ListNoticesDeRestitutionToRestituerQuery,
    ListNoticesDeRestitutionRestitueesQuery,
    ListSecretairesDeSeanceQuery,
    LoggedDocumentsFinder,
    NominationFilesLinkedDocsFinder,
    ProcesVerbalRenderContextFinder,
    ProcesVerbalRenderer,
    ProcesVerbalRepository,
    ProcesVerbauxService,
    NoticeDeRestitutionRenderer,
    NoticesDeRestitutionService,
    ReportedNominationFilesFinder,
    ActedNominationFilesFinder,
  ],
  exports: [DocsService],
})
export class DocsModule {}
