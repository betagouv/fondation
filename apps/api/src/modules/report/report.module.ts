import { forwardRef, Module } from '@nestjs/common';

import { TransparenceModule } from '../session/transparence/transparence.module';

import { MembreReportStatesFinder } from './infrastructure/finders/membre-report-states.finder';
import { ReportOwnersFinder } from './infrastructure/finders/report-owners.finder';
import { DetailReportQuery } from './infrastructure/queries/detail-report.query';
import { GetReportAttachmentUrlQuery } from './infrastructure/queries/get-report-attachment-url.query';
import { ListMembreSessionReportsQuery } from './infrastructure/queries/list-membre-session-reports.query';
import { SearchNominationFileMembresReportQuery } from './infrastructure/queries/search-nomination-file-membres-report.query';
import { ReportRepository } from './infrastructure/report.repository';
import { SessionReportsRepository } from './infrastructure/session-reports.repository';
import { MembreReportsController } from './membre-reports.controller';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';

@Module({
  controllers: [MembreReportsController, ReportController],
  exports: [ReportService],
  imports: [forwardRef(() => TransparenceModule)],
  providers: [
    DetailReportQuery,
    GetReportAttachmentUrlQuery,
    ListMembreSessionReportsQuery,
    MembreReportStatesFinder,
    ReportOwnersFinder,
    ReportRepository,
    ReportService,
    SearchNominationFileMembresReportQuery,
    SessionReportsRepository,
  ],
})
export class ReportModule {}
