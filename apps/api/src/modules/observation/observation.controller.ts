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
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { DateOnly } from '../../utils/date-only';
import { LogAction, observationOfRoute } from '../action-log';
import { FILE_EXTENSIONS, RenameAttachmentDto, UseMultipartBody, type Multipart } from '../framework/files';
import type { Impersonation } from '../shared/policies/personal-content.policies';
import { MEMBRE_ROLES, type RoleEnum } from '../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import {
  AttachMembreCommentScreenshotsDto,
  AttachedMembreCommentScreenshotsDto,
  WriteMembreCommentDto,
} from './infrastructure/dtos/observation-membre-comment.dto';
import {
  CreateObservationDto,
  CreateObservationResponseDto,
  FollowUpOnObservationDto,
  ScheduleObservantAuditionDto,
  UpdateObservationDto,
} from './infrastructure/dtos/observation.dto';
import { ObservationsFilter } from './infrastructure/observation.filter';
import { GetObservationAttachmentUrlResponseDto } from './infrastructure/queries/get-observation-attachment-url.query';
import { GetObservationDetailsResponseDto } from './infrastructure/queries/get-observation-details.query';
import { ListObservationsResponseDto } from './infrastructure/queries/list-observations.query';
import { ObservationService } from './observation.service';

@ApiTags('Observations')
@ApiParam({ format: 'uuid', name: 'sessionId', type: 'string' })
@ApiParam({ format: 'uuid', name: 'propositionId', type: 'string' })
@UseInterceptors(ObservationsFilter)
@Controller('/api/sessions/v2/:sessionId/propositions/:propositionId/observations')
export class ObservationController {
  constructor(private readonly observations: ObservationService) {}

  @Post()
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/observations/${request.params.propositionId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: CreateObservationDto,
  })
  @UsePipes(ZodValidationPipe)
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CreateObservationResponseDto,
  })
  @LogAction('OBSERVATION_ADDED', observationOfRoute)
  async createObservation(
    @AuthedUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Body() { files, form }: Multipart<typeof CreateObservationDto>,
  ): Promise<{ id: string }> {
    return this.observations.createObservation({
      dateReception: new Date(form.dateReception),
      description: form.description,
      files: files ?? [],
      linkedAttachments: form.linkedObservationsAttachments,
      magistratId: form.magistratId,
      propositionId,
      sessionId,
      userId,
    });
  }

  @Get()
  @HasRole()
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListObservationsResponseDto,
  })
  async listObservations(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
  ): Promise<ListObservationsResponseDto> {
    return this.observations.listObservations({
      propositionId,
      role: user.role,
      sessionId,
    });
  }

  @Get('/:observationId')
  @HasRole()
  @ZodResponse({
    status: HttpStatus.OK,
    type: GetObservationDetailsResponseDto,
  })
  async getObservationDetails(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
  ): Promise<GetObservationDetailsResponseDto> {
    return this.observations.getObservationDetails({
      impersonation: user.impersonation,
      observationId,
      propositionId,
      role: user.role,
      sessionId,
      userId: user.id,
    });
  }

  @Get('/:observationId/attachments/:fileId/url')
  @HasRole()
  @ZodResponse({
    status: HttpStatus.OK,
    type: GetObservationAttachmentUrlResponseDto,
  })
  async getObservationAttachmentUrl(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ): Promise<GetObservationAttachmentUrlResponseDto> {
    return this.observations.getObservationAttachmentUrl({
      fileId,
      observationId,
      propositionId,
      role: user.role,
      sessionId,
    });
  }

  @Delete('/:observationId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('OBSERVATION_DELETED', observationOfRoute)
  async deleteObservation(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
  ): Promise<void> {
    await this.observations.deleteObservation({
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @Patch('/:observationId')
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/observations/${request.params.propositionId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: UpdateObservationDto,
  })
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('OBSERVATION_UPDATED', observationOfRoute)
  async updateObservation(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Body() { form, files }: Multipart<typeof UpdateObservationDto>,
  ): Promise<void> {
    await this.observations.updateObservation({
      dateReception: new Date(form.dateReception),
      description: form.description,
      fileIdsToDetach: form.detachFileIds ?? [],
      filesToAttach: files ?? [],
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      linkedAttachments: form.linkedObservationsAttachments,
      magistratId: form.magistratId,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @Patch('/:observationId/attachments/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('OBSERVATION_UPDATED', observationOfRoute)
  async renameObservationAttachment(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.observations.renameObservationAttachment({
      fileId,
      name,
      observationId,
      propositionId,
      sessionId,
    });
  }

  @Post('/:observationId/membre-comments/screenshots')
  @HasRole(...MEMBRE_ROLES)
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/observations/${request.params.propositionId}/membre-comments/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: AttachMembreCommentScreenshotsDto,
  })
  @UsePipes(ZodValidationPipe)
  @ZodResponse({
    status: HttpStatus.OK,
    type: AttachedMembreCommentScreenshotsDto,
  })
  async attachMembreCommentScreenshots(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Body() { files }: Multipart<typeof AttachMembreCommentScreenshotsDto>,
  ): Promise<AttachedMembreCommentScreenshotsDto> {
    return this.observations.attachMembreCommentScreenshots({
      files,
      impersonation: user.impersonation,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @Put('/:observationId/membre-comments')
  @HasRole(...MEMBRE_ROLES)
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writeMembreComment(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Body() { comment }: WriteMembreCommentDto,
  ): Promise<void> {
    await this.observations.writeMembreComment({
      comment,
      impersonation: user.impersonation,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @Put('/:observationId/audition/schedule')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('AUDITION_DATE_DEFINED', observationOfRoute)
  async scheduleObservantAudition(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Body() { auditionDate, auditionTime }: ScheduleObservantAuditionDto,
  ): Promise<void> {
    await this.observations.scheduleObservantAudition({
      auditionDateTime:
        auditionDate && auditionTime ? { date: DateOnly.fromJson(auditionDate), time: auditionTime } : null,
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @Put('/:observationId/follow-up')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  // qualifying an observation changes it in the eyes of the secretariat, like renaming one of its files
  @LogAction('OBSERVATION_UPDATED', observationOfRoute)
  async followUpOnObservation(
    @AuthedUser() user: { id: string },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
    @Body() { followUp, comment }: FollowUpOnObservationDto,
  ) {
    await this.observations.followUpWith({
      comment,
      followUp,
      observationId,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }
}
