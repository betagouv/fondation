import { forwardRef, Module } from '@nestjs/common';

import { MembresModule } from '../membres';
import { TransparenceModule } from '../session/transparence/transparence.module';
import { SimpleAuthModule } from '../simple-auth';

import { DocsService } from './docs.service';
import { DetailsNoticeDeRestitutionMetadataQuery } from './notice-de-restitution/infrastructure/queries/details-notice-de-restitution-metadata.query';
import { DetailsNoticeDeRestitutionPdfDocumentQuery } from './notice-de-restitution/infrastructure/queries/details-notice-de-restitution-pdf-document.query';
import { FindNoticeDeRestitutionDocumentPdfQuery } from './notice-de-restitution/infrastructure/queries/find-notice-de-restitution-document-pdf.query';
import { FindNoticeDeRestitutionDocumentQuery } from './notice-de-restitution/infrastructure/queries/find-notice-de-restitution-document.query';
import { ListNoticesDeRestitutionARestituerQuery } from './notice-de-restitution/infrastructure/queries/list-notices-de-restitution-a-restituer.query';
import { ListNoticesDeRestitutionRestitueQuery } from './notice-de-restitution/infrastructure/queries/list-notices-de-restitution-restitue.query';
import { NoticeDeRestitutionRepository } from './notice-de-restitution/infrastructure/repositories/notice-de-restitution.repository';
import { NoticeDeRestitutionRenderer } from './notice-de-restitution/infrastructure/services/renderers/notice-de-restitution.renderer';
import { InvalidateNoticeDeRestitutionUseCase } from './notice-de-restitution/infrastructure/use-cases/invalidate-notice-de-restitution.use-case';
import { ValidateNoticeDeRestitutionUseCase } from './notice-de-restitution/infrastructure/use-cases/validate-notice-de-restitution.use-case';
import { NoticesDeRestitutionController } from './notice-de-restitution/notices-de-restitution.controller';
import { NoticesDeRestitutionService } from './notice-de-restitution/notices-de-restitution.service';
import { OrdreDuJourRenderContextFinder } from './ordre-du-jour/infrastructure/finders/ordre-du-jour-render-context.finder';
import { OrdreDuJourVersionFinder } from './ordre-du-jour/infrastructure/finders/ordre-du-jour-version.finder';
import { DetailsOrdreDuJourDocumentBlocksQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-document-blocks.query';
import { DetailsOrdreDuJourMetadataQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-metadata.query';
import { DetailsOrdreDuJourPropositionsQuery } from './ordre-du-jour/infrastructure/queries/details-ordre-du-jour-propositions.query';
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
import { DetailsProcesVerbalPropositionNoteQuery } from './proces-verbal/infrastructure/queries/details-proces-verbal-proposition-note.query';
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
import { ActedPropositionsFinder } from './shared/infrastructure/finders/acted-propositions.finder';
import { DocsPropositionsFinder } from './shared/infrastructure/finders/docs-propositions.finder';
import { LoggedDocumentsFinder } from './shared/infrastructure/finders/logged-documents.finder';
import { OrdreDuJourFinder } from './shared/infrastructure/finders/ordre-du-jour.finder';
import { PropositionsInProcesVerbalFinder } from './shared/infrastructure/finders/propositions-in-proces-verbal.finder';
import { PropositionsLinkedDocsFinder } from './shared/infrastructure/finders/propositions-linked-docs.finder';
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
    DetailsOrdreDuJourPropositionsQuery,
    DetailsOrdreDuJourMetadataQuery,
    DetailsProcesVerbalDocumentQuery,
    DetailsProcesVerbalPropositionNoteQuery,
    DetailsProcesVerbalQuery,
    DetailsNoticeDeRestitutionMetadataQuery,
    DetailsNoticeDeRestitutionPdfDocumentQuery,
    DetailsSessionOrdreDuJourQuery,
    DetailsSessionProcesVerbalQuery,
    DocsPropositionsFinder,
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
    ListNoticesDeRestitutionARestituerQuery,
    ListNoticesDeRestitutionRestitueQuery,
    ListSecretairesDeSeanceQuery,
    LoggedDocumentsFinder,
    PropositionsLinkedDocsFinder,
    ProcesVerbalRenderContextFinder,
    ProcesVerbalRenderer,
    ProcesVerbalRepository,
    ProcesVerbauxService,
    NoticeDeRestitutionRenderer,
    NoticesDeRestitutionService,
    PropositionsInProcesVerbalFinder,
    ActedPropositionsFinder,
  ],
  exports: [DocsService],
})
export class DocsModule {}
