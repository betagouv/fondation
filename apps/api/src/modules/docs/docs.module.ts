import { forwardRef, Module } from '@nestjs/common';

import { MembersModule } from '../members';
import { TransparenceModule } from '../session/transparence/transparence.module';
import { SimpleAuthModule } from '../simple-auth';

import { DocsService } from './docs.service';
import { OfficialReportRenderContextFinder } from './official-report/infrastructure/finders/official-report-render-context.finder';
import { OfficialReportVersionFinder } from './official-report/infrastructure/finders/official-report-version.finder';
import { DetailsOfficialReportDocumentQuery } from './official-report/infrastructure/queries/details-official-report-document.query';
import { DetailsOfficialReportFileNoteQuery } from './official-report/infrastructure/queries/details-official-report-file-note.query';
import { DetailsOfficialReportQuery } from './official-report/infrastructure/queries/details-official-report.query';
import { DetailsSessionOfficialReportQuery } from './official-report/infrastructure/queries/details-session-official-report.query';
import { FindOfficialReportDocumentPdfQuery } from './official-report/infrastructure/queries/find-official-report-document-pdf.query';
import { FindOfficialReportDocumentQuery } from './official-report/infrastructure/queries/find-official-report-document.query';
import { OfficialReportRepository } from './official-report/infrastructure/repositories/official-report.repository';
import { OfficialReportRenderer } from './official-report/infrastructure/services/renderers/official-report.renderer';
import { InvalidateOfficialReportUseCase } from './official-report/infrastructure/use-cases/invalidate-official-report.use-case';
import { OfficialReportsController } from './official-report/official-reports.controller';
import { OfficialReportsService } from './official-report/official-reports.service';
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
  imports: [SimpleAuthModule, forwardRef(() => TransparenceModule), MembersModule],
  controllers: [
    DocsController,
    OrdresDuJourController,
    OfficialReportsController,
    PresentationPlansController,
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
    DetailsOfficialReportDocumentQuery,
    DetailsOfficialReportFileNoteQuery,
    DetailsOfficialReportQuery,
    DetailsPresentationPlanMetadataQuery,
    DetailsPresentationPlanPdfDocumentQuery,
    DetailsSessionOrdreDuJourQuery,
    DetailsSessionOfficialReportQuery,
    DocsNominationFilesFinder,
    DocsService,
    FindOrdreDuJourDocumentPdfQuery,
    FindOrdreDuJourDocumentQuery,
    FindJusticeContactsQuery,
    FindOfficialReportDocumentPdfQuery,
    FindOfficialReportDocumentQuery,
    FindPresentationPlanDocumentPdfQuery,
    FindPresentationPlanDocumentQuery,
    FindSessionDocsQuery,
    InvalidateOfficialReportUseCase,
    InvalidatePresentationPlanUseCase,
    ValidatePresentationPlanUseCase,
    OfficialReportVersionFinder,
    InvalidateOrdresDuJourUseCase,
    InvalidateDocsUseCase,
    IsSessionReadyForDocGenerationQuery,
    JusticePresentationPlanRepository,
    ListNonPresentedPlansQuery,
    ListPresentedPlansQuery,
    ListSecretairesDeSeanceQuery,
    LoggedDocumentsFinder,
    NominationFilesLinkedDocsFinder,
    OfficialReportRenderContextFinder,
    OfficialReportRenderer,
    OfficialReportRepository,
    OfficialReportsService,
    PresentationPlanRenderer,
    PresentationPlansService,
    ReportedNominationFilesFinder,
    ActedNominationFilesFinder,
  ],
  exports: [DocsService],
})
export class DocsModule {}
