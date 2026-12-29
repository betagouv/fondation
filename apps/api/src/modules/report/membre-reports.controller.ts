import { Controller, ForbiddenException, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import type { RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import { ListedMembreSessionReportsDto } from './infrastructure/queries/list-membre-session-reports.query';
import { FoundNominationFileMembresReportDto } from './infrastructure/queries/search-nomination-file-membres-report.query';
import { ReportService } from './report.service';

@ApiTags('Membres')
@Controller('/api/membres/v1')
export class MembreReportsController {
  constructor(private readonly reports: ReportService) {}

  @HasRole()
  @Get('/:userId/sessions/transparence/garde-des-sceaux/:sessionId/reports')
  @ZodResponse({ status: HttpStatus.OK, type: ListedMembreSessionReportsDto })
  listMembreSessionReports(
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @AuthedUser() authUser: { id: string; role: RoleEnum },
  ): Promise<ListedMembreSessionReportsDto> {
    if (userId !== authUser.id) throw new ForbiddenException();

    return this.reports.listMembreSessionReports({ sessionId, user: authUser });
  }

  @HasRole()
  @Get('/:userId/sessions/transparence/garde-des-sceaux/:sessionId/files/:nominationFileId/reports')
  @ZodResponse({ status: HttpStatus.OK, type: FoundNominationFileMembresReportDto })
  searchNominationFileMembresReport(
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @Param('nominationFileId') nominationFileId: string,
    @AuthedUser() authUser: { id: string },
  ): Promise<FoundNominationFileMembresReportDto> {
    if (userId !== authUser.id) throw new ForbiddenException();

    return this.reports.searchNominationFileMembresReport({ nominationFileId, sessionId, userId });
  }
}
