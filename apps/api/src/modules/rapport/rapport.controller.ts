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

import { LogAction, rapportOfRoute, when } from '../action-log';
import { FILE_EXTENSIONS, UseMultipartBody, type Multipart } from '../framework/files';
import type { Impersonation } from '../shared/policies/personal-content.policies';
import { MEMBRE_ROLES, type RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import {
  AttachedScreenshotsDto,
  AttachRapportFileDto,
  AttachRapportFileQueryDto,
  AttachScreenshotsDto,
  UpdateRapportDto,
  UpdateRapportRuleValidationDto,
} from './infrastructure/dtos/rapport.dto';
import { DetailedRapportDto } from './infrastructure/queries/detail-rapport.query';
import { GeneratedRapportAttachmentUrlDto } from './infrastructure/queries/get-rapport-attachment-url.query';
import { RapportService } from './rapport.service';

@ApiTags('Rapports')
@Controller('/api/rapports/v2')
export class RapportController {
  constructor(private readonly rapports: RapportService) {}

  @Post('/:rapportId/files')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseMultipartBody({
    // `reports` is the former name of the rapport: the files already stored keep that folder, and the new ones join them
    destination: ({ request, id, mimetype }) =>
      `reports/${request.params.rapportId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: AttachRapportFileDto,
  })
  // the attachments, the rules and the screenshots are part of the rapport, like its text
  @LogAction('RAPPORT_UPDATED', rapportOfRoute)
  attachFiles(
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @Query(ZodValidationPipe) query: AttachRapportFileQueryDto,
    @Body() { files }: Multipart<typeof AttachRapportFileDto>,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<void> {
    return this.rapports.attachFiles({
      fileUsage: query.usage,
      files,
      impersonation: user.impersonation,
      rapportId,
      userId: user.id,
    });
  }

  @Delete('/:rapportId/files/:fileId')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('RAPPORT_UPDATED', rapportOfRoute)
  async detachAttachment(
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<void> {
    await this.rapports.detachAttachment({
      fileId,
      impersonation: user.impersonation,
      rapportId,
      userId: user.id,
    });
  }

  @Post('/:rapportId/screenshots')
  @HasRole(...MEMBRE_ROLES)
  @UseMultipartBody({
    schema: AttachScreenshotsDto,
    destination: ({ id, mimetype, request }) =>
      `reports/${request.params.rapportId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
  })
  @ZodResponse({ status: HttpStatus.OK, type: AttachedScreenshotsDto })
  @LogAction('RAPPORT_UPDATED', rapportOfRoute)
  async attachScreenshots(
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @Body() { files }: Multipart<typeof AttachScreenshotsDto>,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
  ): Promise<AttachedScreenshotsDto> {
    return this.rapports.attachScreenshots({
      files,
      impersonation: user.impersonation,
      rapportId,
      userId: user.id,
    });
  }

  @Get('/:rapportId/files/:fileId/url')
  @HasRole(...MEMBRE_ROLES)
  @ZodResponse({ type: GeneratedRapportAttachmentUrlDto, status: HttpStatus.OK })
  getAttachmentUrl(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ): Promise<GeneratedRapportAttachmentUrlDto> {
    return this.rapports.getAttachmentUrl({ fileId, rapportId, user });
  }

  @Get('/:rapportId')
  @HasRole()
  @ZodResponse({ type: DetailedRapportDto, status: HttpStatus.OK })
  async detailRapport(
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
  ): Promise<DetailedRapportDto> {
    return this.rapports.detailRapport({ user, rapportId });
  }

  @Patch('/:rapportId')
  @HasRole(...MEMBRE_ROLES)
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  // saved while the membre types, its text gives one line a day; its status, one line each time
  @LogAction(
    'RAPPORT_UPDATED',
    when((body) => (body as UpdateRapportDto).comment !== undefined, rapportOfRoute),
  )
  @LogAction(
    'RAPPORT_STATUS_DEFINED',
    when((body) => (body as UpdateRapportDto).status !== undefined, rapportOfRoute),
  )
  async updateRapport(
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Body() { comment, status }: UpdateRapportDto,
  ) {
    await this.rapports.updateRapport({
      data: { comment, status },
      impersonation: user.impersonation,
      rapportId,
      rapporteurId: user.id,
    });
  }

  @Put('/:rapportId/rules/:ruleId')
  @HasRole(...MEMBRE_ROLES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('RAPPORT_UPDATED', rapportOfRoute)
  async updateRapportRuleValidation(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Param('rapportId', ParseUUIDPipe) rapportId: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Body() { isValidated }: UpdateRapportRuleValidationDto,
  ) {
    await this.rapports.updateRuleValidation({
      impersonation: user.impersonation,
      isValidated,
      rapportId,
      rapporteurId: user.id,
      ruleId,
    });
  }
}
