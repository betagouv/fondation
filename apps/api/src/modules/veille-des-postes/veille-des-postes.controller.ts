import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
  type StreamableFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { DateOnly } from '../../utils/date-only';
import {
  ListCourtOfCassationPoolApplicationsDto,
  ListedPoolApplicationsDto,
  ListPoolApplicationsDto,
} from '../calls-for-applications/infrastructure/queries/list-pool-applications.query';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  type Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import {
  COURT_OF_CASSATION_POSITIONS,
  type CourtOfCassationPosition,
} from '../shared/court-of-cassation-position.enum';
import { CSM_READER_ROLES } from '../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import type { VeilleReader } from './domain/veille-reader';
import { WritePositionCommentDto } from './infrastructure/dtos/position-comment.dto';
import { DeclarePositionVacancyDto } from './infrastructure/dtos/position-vacancy.dto';
import {
  ListCourtOfAppealFirstPresidentsDto,
  ListCourtOfCassationHoldersDto,
  ListJudicialCourtPresidentsDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import { FoundPositionCommentDto } from './infrastructure/queries/find-position-comment.query';
import { FoundPositionVacancyDto } from './infrastructure/queries/find-position-vacancy.query';
import { ListedCourtOfAppealFirstPresidentsDto } from './infrastructure/queries/list-court-of-appeal-first-presidents.query';
import { ListedCourtOfCassationHoldersDto } from './infrastructure/queries/list-court-of-cassation-holders.query';
import { ListedJudicialCourtPresidentsDto } from './infrastructure/queries/list-judicial-court-presidents.query';
import { OpenedPositionVacancyAttachmentDto } from './infrastructure/queries/open-position-vacancy-attachment.query';
import { VeilleDesPostesFilter } from './infrastructure/veille-des-postes.filter';
import { VeilleDesPostesService } from './veille-des-postes.service';

const COURT_OF_CASSATION_POSITION_ENUM = Object.fromEntries(
  COURT_OF_CASSATION_POSITIONS.map((position) => [position, position]),
);

@ApiTags('Veille des postes')
@UseInterceptors(VeilleDesPostesFilter)
@Controller('/api/veille-des-postes/v1')
export class VeilleDesPostesController {
  constructor(private readonly veilleDesPostes: VeilleDesPostesService) {}

  @Get('/cours-d-appel')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedCourtOfAppealFirstPresidentsDto })
  listCourtOfAppealFirstPresidents(
    @Query() query: ListCourtOfAppealFirstPresidentsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedCourtOfAppealFirstPresidentsDto> {
    return this.veilleDesPostes.listCourtOfAppealFirstPresidents({
      alerts: query.alerts ?? [],
      deadlines: query.deadlines ?? [],
      pagination,
      reader,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses ?? [],
    });
  }

  @Get('/cour-de-cassation')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedCourtOfCassationHoldersDto })
  listCourtOfCassationHolders(
    @Query() query: ListCourtOfCassationHoldersDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedCourtOfCassationHoldersDto> {
    return this.veilleDesPostes.listCourtOfCassationHolders({
      alerts: query.alerts ?? [],
      deadlines: query.deadlines ?? [],
      pagination,
      positions: query.positions ?? [],
      reader,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses ?? [],
    });
  }

  @Get('/tribunaux-judiciaires')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedJudicialCourtPresidentsDto })
  listJudicialCourtPresidents(
    @Query() query: ListJudicialCourtPresidentsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedJudicialCourtPresidentsDto> {
    return this.veilleDesPostes.listJudicialCourtPresidents({
      alerts: query.alerts ?? [],
      deadlines: query.deadlines ?? [],
      pagination,
      reader,
      ressorts: query.ressorts ?? [],
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses ?? [],
    });
  }

  @Put('/titulaires/:magistratId/vacance')
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) =>
      `veille-des-postes/${request.params.magistratId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: DeclarePositionVacancyDto,
  })
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async declarePositionVacancy(
    @AuthedUserId() authorId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Body() { files, form }: Multipart<typeof DeclarePositionVacancyDto>,
  ): Promise<void> {
    await this.veilleDesPostes.declarePositionVacancy({
      authorId,
      files: files ?? [],
      magistratId,
      reason: form.reason,
      reasonDetail: form.reasonDetail ?? null,
      startDate: DateOnly.fromString(form.startDate, 'yyyy-MM-dd'),
    });
  }

  @Get('/juridictions/:courtId/candidatures')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedPoolApplicationsDto })
  listCourtPoolApplications(
    @Param('courtId') courtId: string,
    @Query() query: ListPoolApplicationsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedPoolApplicationsDto> {
    return this.veilleDesPostes.listCourtPoolApplications({
      courtId,
      magistratStatuses: query.magistratStatuses ?? [],
      pagination,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/juridictions/:courtId/candidatures.xlsx')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listCourtPoolApplicationsAsExcel(
    @Param('courtId') courtId: string,
    @Query() query: ListPoolApplicationsDto,
  ): Promise<StreamableFile> {
    return this.veilleDesPostes.listCourtPoolApplicationsAsExcel({
      courtId,
      magistratStatuses: query.magistratStatuses ?? [],
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/cour-de-cassation/:position/candidatures')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ApiParam({ enum: COURT_OF_CASSATION_POSITIONS, name: 'position' })
  @ZodResponse({ status: HttpStatus.OK, type: ListedPoolApplicationsDto })
  listCourtOfCassationPoolApplications(
    @Param(
      'position',
      new ParseEnumPipe(COURT_OF_CASSATION_POSITION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    position: CourtOfCassationPosition,
    @Query() query: ListCourtOfCassationPoolApplicationsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedPoolApplicationsDto> {
    return this.veilleDesPostes.listCourtOfCassationPoolApplications({
      chamber: query.chamber ?? null,
      magistratStatuses: query.magistratStatuses ?? [],
      pagination,
      position,
      profiledPostId: query.profiledPostId ?? null,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/cour-de-cassation/:position/candidatures.xlsx')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiParam({ enum: COURT_OF_CASSATION_POSITIONS, name: 'position' })
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listCourtOfCassationPoolApplicationsAsExcel(
    @Param(
      'position',
      new ParseEnumPipe(COURT_OF_CASSATION_POSITION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    position: CourtOfCassationPosition,
    @Query() query: ListCourtOfCassationPoolApplicationsDto,
  ): Promise<StreamableFile> {
    return this.veilleDesPostes.listCourtOfCassationPoolApplicationsAsExcel({
      chamber: query.chamber ?? null,
      magistratStatuses: query.magistratStatuses ?? [],
      position,
      profiledPostId: query.profiledPostId ?? null,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/juridictions/:courtId/commentaire')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPositionCommentDto })
  findCourtComment(
    @AuthedUser() reader: VeilleReader,
    @Param('courtId') courtId: string,
  ): Promise<FoundPositionCommentDto> {
    return this.veilleDesPostes.findCourtComment({ courtId, reader });
  }

  @Get('/titulaires/:magistratId/commentaire')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPositionCommentDto })
  findPositionComment(
    @AuthedUser() reader: VeilleReader,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
  ): Promise<FoundPositionCommentDto> {
    return this.veilleDesPostes.findPositionComment({ magistratId, reader });
  }

  @Get('/titulaires/:magistratId/vacance')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPositionVacancyDto })
  findPositionVacancy(
    @AuthedUser() reader: VeilleReader,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
  ): Promise<FoundPositionVacancyDto> {
    return this.veilleDesPostes.findPositionVacancy({ magistratId, reader });
  }

  /** @warning this is a mutation: it signs a URL */
  @Get('/titulaires/:magistratId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: OpenedPositionVacancyAttachmentDto })
  openPositionVacancyAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
  ): Promise<OpenedPositionVacancyAttachmentDto> {
    return this.veilleDesPostes.openPositionVacancyAttachment({ fileId, magistratId });
  }

  @Delete('/titulaires/:magistratId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePositionVacancyAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
  ): Promise<void> {
    await this.veilleDesPostes.removePositionVacancyAttachment({ fileId, magistratId });
  }

  @Patch('/titulaires/:magistratId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async renamePositionVacancyAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.veilleDesPostes.renamePositionVacancyAttachment({ fileId, magistratId, name });
  }

  @Delete('/titulaires/:magistratId/vacance')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdrawPositionVacancy(@Param('magistratId', ParseUUIDPipe) magistratId: string): Promise<void> {
    await this.veilleDesPostes.withdrawPositionVacancy({ magistratId });
  }

  @Put('/juridictions/:courtId/commentaire')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writeCourtComment(
    @AuthedUserId() authorId: string,
    @Param('courtId') courtId: string,
    @Body() { comment }: WritePositionCommentDto,
  ): Promise<void> {
    await this.veilleDesPostes.writeCourtComment({ authorId, comment, courtId });
  }

  @Put('/titulaires/:magistratId/commentaire')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writePositionComment(
    @AuthedUserId() authorId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Body() { comment }: WritePositionCommentDto,
  ): Promise<void> {
    await this.veilleDesPostes.writePositionComment({ authorId, comment, magistratId });
  }
}
