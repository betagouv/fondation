import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { LogAction, reportOfRoute, when } from '../action-log';
import { FILE_EXTENSIONS, UseMultipartBody, type Multipart } from '../framework/files';
import type { Impersonation } from '../shared/policies/personal-content.policies';
import { MEMBRE_ROLES, type RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import {
  AttachedScreenshotsDto,
  AttachReportFileDto,
  AttachReportFileQueryDto,
  AttachScreenshotsDto,
  UpdateReportDto,
  UpdateReportRuleValidationDto,
} from './infrastructure/dtos/report.dto';
import { DetailedReportDto } from './infrastructure/queries/detail-report.query';
import { GeneratedReportAttachmentUrlDto } from './infrastructure/queries/get-report-attachment-url.query';
import { ReportService } from './report.service';

@ApiTags('Reports')
@Controller('/api/reports/v2')
export class ReportController {
  constructor(private readonly reports: ReportService) {}

  @Post('/:reportId/files')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `reports/${request.params.reportId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: AttachReportFileDto,
  })
  // the attachments, the rules and the screenshots are part of the report, like its text
  @LogAction('REPORT_UPDATED', reportOfRoute)
  attachFiles(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Query(ZodValidationPipe) query: AttachReportFileQueryDto,
    @Body() { files }: Multipart<typeof AttachReportFileDto>,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<void> {
    return this.reports.attachFiles({
      fileUsage: query.usage,
      files,
      impersonation: user.impersonation,
      reportId,
      userId: user.id,
    });
  }

  @Delete('/:reportId/files/:fileId')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('REPORT_UPDATED', reportOfRoute)
  async detachAttachment(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<void> {
    await this.reports.detachAttachment({
      fileId,
      impersonation: user.impersonation,
      reportId,
      userId: user.id,
    });
  }

  @Post('/:reportId/screenshots')
  @HasRole(...MEMBRE_ROLES)
  @UseMultipartBody({
    schema: AttachScreenshotsDto,
    destination: ({ id, mimetype, request }) =>
      `reports/${request.params.reportId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
  })
  @ZodResponse({ status: HttpStatus.OK, type: AttachedScreenshotsDto })
  @LogAction('REPORT_UPDATED', reportOfRoute)
  async attachScreenshots(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() { files }: Multipart<typeof AttachScreenshotsDto>,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<AttachedScreenshotsDto> {
    return this.reports.attachScreenshots({
      files,
      impersonation: user.impersonation,
      reportId,
      userId: user.id,
    });
  }

  @Get('/:reportId/files/:fileId/url')
  @HasRole(...MEMBRE_ROLES)
  @ZodResponse({ type: GeneratedReportAttachmentUrlDto, status: HttpStatus.OK })
  getAttachmentUrl(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ): Promise<GeneratedReportAttachmentUrlDto> {
    return this.reports.getAttachmentUrl({ fileId, reportId, user });
  }

  @Get('/:reportId')
  @HasRole()
  @ZodResponse({ type: DetailedReportDto, status: HttpStatus.OK })
  async detailReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
  ): Promise<DetailedReportDto> {
    return this.reports.detailReport({ user, reportId });
  }

  @Patch('/:reportId')
  @HasRole(...MEMBRE_ROLES)
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  // saved while the membre types, its text gives one line a day; its status, one line each time
  @LogAction('REPORT_UPDATED', when((body) => (body as UpdateReportDto).comment !== undefined, reportOfRoute))
  @LogAction(
    'REPORT_STATUS_DEFINED',
    when((body) => (body as UpdateReportDto).status !== undefined, reportOfRoute),
  )
  async updateReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Body() { comment, status }: UpdateReportDto,
  ) {
    await this.reports.updateReport({
      data: { comment, status },
      impersonation: user.impersonation,
      reportId,
      rapporteurId: user.id,
    });
  }

  @Put('/:reportId/rules/:ruleId')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('REPORT_UPDATED', reportOfRoute)
  async updateReportRuleValidation(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Body() { isValidated }: UpdateReportRuleValidationDto,
  ) {
    await this.reports.updateRuleValidation({
      impersonation: user.impersonation,
      isValidated,
      reportId,
      rapporteurId: user.id,
      ruleId,
    });
  }
}
