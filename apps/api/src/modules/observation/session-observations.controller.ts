import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { LogAction, pathParam, targetOfNominationFiles } from '../action-log';
import { FILE_EXTENSIONS, type Multipart, UseMultipartBody } from '../framework/files';
import { ApiPaginated, type Pagination, QueryPagination } from '../framework/pagination';
import type { RoleEnum } from '../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import {
  CreateObservationsDto,
  FollowUpOnObservationsDto,
  ListObservationsAttachmentsQueryDto,
} from './infrastructure/dtos/observation.dto';
import {
  CountedSessionObservationsDto,
  ListedObservedNominationFilesDto,
  ListedSessionObservationsDto,
  ListObservedNominationFilesQueryDto,
  ListSessionObservationsQueryDto,
} from './infrastructure/dtos/session-observation.dto';
import { ObservationsFilter } from './infrastructure/observation.filter';
import { ListedObservationsAttachmentsDto } from './infrastructure/queries/list-observations-attachments.query';
import { ObservationService } from './observation.service';

@ApiTags('Observations')
@UseInterceptors(ObservationsFilter)
@Controller('/api/sessions/v2/:sessionId/observations')
export class SessionObservationsController {
  constructor(private readonly observations: ObservationService) {}

  @Get()
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedSessionObservationsDto })
  listSessionObservations(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @QueryPagination() pagination: Pagination,
    @Query(ZodValidationPipe) query: ListSessionObservationsQueryDto,
  ): Promise<ListedSessionObservationsDto> {
    return this.observations.listSessionObservations({
      filters: { followUps: query.followUps, search: query.search ?? null },
      pagination,
      role: user.role,
      sessionId,
      sortBy: query.sortBy ?? null,
      sortDesc: query.sortDesc,
    });
  }

  @Get('/count')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: CountedSessionObservationsDto })
  countSessionObservations(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<CountedSessionObservationsDto> {
    return this.observations.countSessionObservations({ role: user.role, sessionId });
  }

  @Get('/attachments')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedObservationsAttachmentsDto,
  })
  listObservationsAttachments(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query() query: ListObservationsAttachmentsQueryDto,
  ): Promise<ListedObservationsAttachmentsDto> {
    return this.observations.listObservationsAttachments({
      sessionId,
      magistratId: query.magistratId,
      excludeObservationId: query.excludeObservationId,
    });
  }

  @Get('/observed-nomination-files')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedObservedNominationFilesDto })
  listObservedNominationFiles(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query(ZodValidationPipe) query: ListObservedNominationFilesQueryDto,
  ): Promise<ListedObservedNominationFilesDto> {
    return this.observations.listObservedNominationFiles({ magistratId: query.magistratId, sessionId });
  }

  @Post()
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UseMultipartBody({
    // uploaded once for every proposition: the path names none of them
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/observations/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: CreateObservationsDto,
  })
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('OBSERVATION_ADDED', (request) => [
    targetOfNominationFiles({
      nominationFileIds: (request.body as Multipart<typeof CreateObservationsDto>).form.nominationFileIds,
      sessionId: pathParam(request, 'sessionId'),
    }),
  ])
  async createObservations(
    @AuthedUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() { files, form }: Multipart<typeof CreateObservationsDto>,
  ): Promise<void> {
    await this.observations.createObservations({
      dateReception: new Date(form.dateReception),
      description: form.description,
      files: files ?? [],
      linkedAttachments: form.linkedObservationsAttachments,
      magistratId: form.magistratId,
      nominationFileIds: form.nominationFileIds,
      sessionId,
      userId,
    });
  }

  @Put('/follow-up')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  // like an outcome decided in bulk, the line is about the session, not each observation
  @LogAction('OBSERVATION_UPDATED')
  async followUpOnObservations(
    @AuthedUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() { comment, followUp, observationIds }: FollowUpOnObservationsDto,
  ): Promise<void> {
    await this.observations.followUpOnObservations({ comment, followUp, observationIds, sessionId, userId });
  }
}
