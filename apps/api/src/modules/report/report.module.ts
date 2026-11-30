import { forwardRef, Module } from '@nestjs/common';

import { TransparenceModule } from '../session/transparence/transparence.module';

import { MemberReportStatesFinder } from './infrastructure/finders/member-report-states.finder';
import { ReportOwnersFinder } from './infrastructure/finders/report-owners.finder';
import { DetailReportQuery } from './infrastructure/queries/detail-report.query';
import { GetReportAttachmentUrlQuery } from './infrastructure/queries/get-report-attachment-url.query';
import { ListMemberSessionReportsQuery } from './infrastructure/queries/list-member-session-reports.query';
import { SearchNominationFileMembersReportQuery } from './infrastructure/queries/search-nomination-file-members-report.query';
import { ReportRepository } from './infrastructure/report.repository';
import { SessionReportsRepository } from './infrastructure/session-reports.repository';
import { MemberReportsController } from './member-reports.controller';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';

@Module({
  controllers: [MemberReportsController, ReportController],
  exports: [ReportService],
  imports: [forwardRef(() => TransparenceModule)],
  providers: [
    DetailReportQuery,
    GetReportAttachmentUrlQuery,
    ListMemberSessionReportsQuery,
    MemberReportStatesFinder,
    ReportOwnersFinder,
    ReportRepository,
    ReportService,
    SearchNominationFileMembersReportQuery,
    SessionReportsRepository,
  ],
})
export class ReportModule {}
