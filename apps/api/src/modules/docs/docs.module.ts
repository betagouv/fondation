import { forwardRef, Module } from '@nestjs/common';

import { MembresModule } from '../membres';
import { TransparenceModule } from '../session/transparence/transparence.module';
import { SimpleAuthModule } from '../simple-auth';

import { DocsService } from './docs.service';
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
import { DetailsPresentationPlanMetadataQuery } from './presentation-plan/infrastructure/queries/details-presentation-plan-metadata.query';
import { DetailsPresentationPlanPdfDocumentQuery } from './presentation-plan/infrastructure/queries/details-presentation-plan-pdf-document.query';
import { FindPresentationPlanDocumentPdfQuery } from './presentation-plan/infrastructure/queries/find-presentation-plan-document-pdf.query';
import { FindPresentationPlanDocumentQuery } from './presentation-plan/infrastructure/queries/find-presentation-plan-document.query';
import { ListNonPresentedPlansQuery } from './presentation-plan/infrastructure/queries/list-non-presented-plans.query';
import { ListPresentedPlansQuery } from './presentation-plan/infrastructure/queries/list-presented-plans.query';
import { JusticePresentationPlanRepository } from './presentation-plan/infrastructure/repositories/justice-presentation-plan.repository';
import { PresentationPlanRenderer } from './presentation-plan/infrastructure/services/renderers/presentation-plan.renderer';
import { InvalidatePresentationPlanUseCase } from './presentation-plan/infrastructure/use-cases/invalidate-presentation-plan.use-case';
import { ValidatePresentationPlanUseCase } from './presentation-plan/infrastructure/use-cases/validate-presentation-plan.use-case';
import { PresentationPlansController } from './presentation-plan/presentation-plans.controller';
import { PresentationPlansService } from './presentation-plan/presentation-plans.service';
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
import { FindJusticeContactsQuery } from './shared/infrastructure/queries/find-justice-contacts.query';
import { FindSessionDocsQuery } from './shared/infrastructure/queries/find-session-docs.query';
import { IsSessionReadyForDocGenerationQuery } from './shared/infrastructure/queries/is-session-ready-for-doc-generation.query';
import { ListSecretairesDeSeanceQuery } from './shared/infrastructure/queries/list-secretaires-de-seance.query';
import { InvalidateDocsUseCase } from './shared/infrastructure/use-cases/invalidate-docs.use-case';

@Module({
  imports: [SimpleAuthModule, forwardRef(() => TransparenceModule), MembresModule],
  controllers: [DocsController, OrdresDuJourController, ProcesVerbauxController, PresentationPlansController],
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
    DetailsPresentationPlanMetadataQuery,
    DetailsPresentationPlanPdfDocumentQuery,
    DetailsSessionOrdreDuJourQuery,
    DetailsSessionProcesVerbalQuery,
    DocsNominationFilesFinder,
    DocsService,
    FindOrdreDuJourDocumentPdfQuery,
    FindOrdreDuJourDocumentQuery,
    FindJusticeContactsQuery,
    FindProcesVerbalDocumentPdfQuery,
    FindProcesVerbalDocumentQuery,
    FindPresentationPlanDocumentPdfQuery,
    FindPresentationPlanDocumentQuery,
    FindSessionDocsQuery,
    InvalidateProcesVerbalUseCase,
    InvalidatePresentationPlanUseCase,
    ValidatePresentationPlanUseCase,
    ProcesVerbalVersionFinder,
    InvalidateOrdresDuJourUseCase,
    InvalidateDocsUseCase,
    IsSessionReadyForDocGenerationQuery,
    JusticePresentationPlanRepository,
    ListNonPresentedPlansQuery,
    ListPresentedPlansQuery,
    ListSecretairesDeSeanceQuery,
    LoggedDocumentsFinder,
    NominationFilesLinkedDocsFinder,
    ProcesVerbalRenderContextFinder,
    ProcesVerbalRenderer,
    ProcesVerbalRepository,
    ProcesVerbauxService,
    PresentationPlanRenderer,
    PresentationPlansService,
    ReportedNominationFilesFinder,
    ActedNominationFilesFinder,
  ],
  exports: [DocsService],
})
export class DocsModule {}
