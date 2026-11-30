import { forwardRef, Module } from '@nestjs/common';

import { MembersModule } from '../members';
import { TransparenceModule } from '../session/transparence/transparence.module';
import { SimpleAuthModule } from '../simple-auth';

import { AgendasController } from './agenda/agendas.controller';
import { AgendasService } from './agenda/agendas.service';
import { AgendaRenderContextFinder } from './agenda/infrastructure/finders/agenda-render-context.finder';
import { AgendaVersionFinder } from './agenda/infrastructure/finders/agenda-version.finder';
import { DetailsAgendaDocumentBlocksQuery } from './agenda/infrastructure/queries/details-agenda-document-blocks.query';
import { DetailsAgendaFilesQuery } from './agenda/infrastructure/queries/details-agenda-files.query';
import { DetailsAgendaMetadataQuery } from './agenda/infrastructure/queries/details-agenda-metadata.query';
import { DetailsSessionAgendaQuery } from './agenda/infrastructure/queries/details-session-agenda.query';
import { FindAgendaDocumentPdfQuery } from './agenda/infrastructure/queries/find-agenda-document-pdf.query';
import { FindAgendaDocumentQuery } from './agenda/infrastructure/queries/find-agenda-document.query';
import { AgendaRepository } from './agenda/infrastructure/repositories/agenda.repository';
import { AgendaRenderer } from './agenda/infrastructure/services/renderers/agenda.renderer';
import { InvalidateAgendasUseCase } from './agenda/infrastructure/use-cases/invalidate-agenda.use-case';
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
import { AgendaFinder } from './shared/infrastructure/finders/agenda.finder';
import { DocsNominationFilesFinder } from './shared/infrastructure/finders/docs-nomination-files.finder';
import { LoggedDocumentsFinder } from './shared/infrastructure/finders/logged-documents.finder';
import { NominationFilesLinkedDocsFinder } from './shared/infrastructure/finders/nomination-files-linked-docs.finder';
import { ReportedNominationFilesFinder } from './shared/infrastructure/finders/reported-nomination-files.finder';
import { FindJusticeContactsQuery } from './shared/infrastructure/queries/find-justice-contacts.query';
import { FindSessionDocsQuery } from './shared/infrastructure/queries/find-session-docs.query';
import { IsSessionReadyForDocGenerationQuery } from './shared/infrastructure/queries/is-session-ready-for-doc-generation.query';
import { ListSecretariesGeneralQuery } from './shared/infrastructure/queries/list-secretaries-general.query';
import { InvalidateDocsUseCase } from './shared/infrastructure/use-cases/invalidate-docs.use-case';

@Module({
  imports: [SimpleAuthModule, forwardRef(() => TransparenceModule), MembersModule],
  controllers: [DocsController, AgendasController, OfficialReportsController, PresentationPlansController],
  providers: [
    AgendaFinder,
    AgendaRenderContextFinder,
    AgendaVersionFinder,
    AgendaRenderer,
    AgendaRepository,
    AgendasService,
    DetailsAgendaDocumentBlocksQuery,
    DetailsAgendaFilesQuery,
    DetailsAgendaMetadataQuery,
    DetailsOfficialReportDocumentQuery,
    DetailsOfficialReportFileNoteQuery,
    DetailsOfficialReportQuery,
    DetailsPresentationPlanMetadataQuery,
    DetailsPresentationPlanPdfDocumentQuery,
    DetailsSessionAgendaQuery,
    DetailsSessionOfficialReportQuery,
    DocsNominationFilesFinder,
    DocsService,
    FindAgendaDocumentPdfQuery,
    FindAgendaDocumentQuery,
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
    InvalidateAgendasUseCase,
    InvalidateDocsUseCase,
    IsSessionReadyForDocGenerationQuery,
    JusticePresentationPlanRepository,
    ListNonPresentedPlansQuery,
    ListPresentedPlansQuery,
    ListSecretariesGeneralQuery,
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
