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
  ListedVivierDto,
  ListVivierDto,
  ListVivierOfCourDeCassationDto,
} from '../calls-for-applications/infrastructure/queries/list-vivier.query';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  type Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import {
  COUR_DE_CASSATION_POSITIONS,
  type CourDeCassationPosition,
} from '../shared/cour-de-cassation-position.enum';
import { CSM_READER_ROLES } from '../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import type { VeilleReader } from './domain/veille-reader';
import { WritePositionCommentDto } from './infrastructure/dtos/position-comment.dto';
import { DeclarePositionVacancyDto } from './infrastructure/dtos/position-vacancy.dto';
import {
  ListCourDAppelFirstPresidentsDto,
  ListCourDeCassationHoldersDto,
  ListTribunalJudiciairePresidentsDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import { FoundPositionCommentDto } from './infrastructure/queries/find-position-comment.query';
import { FoundPositionVacancyDto } from './infrastructure/queries/find-position-vacancy.query';
import { ListedCourDAppelFirstPresidentsDto } from './infrastructure/queries/list-cour-d-appel-first-presidents.query';
import { ListedCourDeCassationHoldersDto } from './infrastructure/queries/list-cour-de-cassation-holders.query';
import { ListedTribunalJudiciairePresidentsDto } from './infrastructure/queries/list-tribunal-judiciaire-presidents.query';
import { OpenedPositionVacancyAttachmentDto } from './infrastructure/queries/open-position-vacancy-attachment.query';
import { VeilleDesPostesFilter } from './infrastructure/veille-des-postes.filter';
import { VeilleDesPostesService } from './veille-des-postes.service';

const COUR_DE_CASSATION_POSITION_ENUM = Object.fromEntries(
  COUR_DE_CASSATION_POSITIONS.map((position) => [position, position]),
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedCourDAppelFirstPresidentsDto })
  listCourDAppelFirstPresidents(
    @Query() query: ListCourDAppelFirstPresidentsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedCourDAppelFirstPresidentsDto> {
    return this.veilleDesPostes.listCourDAppelFirstPresidents({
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedCourDeCassationHoldersDto })
  listCourDeCassationHolders(
    @Query() query: ListCourDeCassationHoldersDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedCourDeCassationHoldersDto> {
    return this.veilleDesPostes.listCourDeCassationHolders({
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedTribunalJudiciairePresidentsDto })
  listTribunalJudiciairePresidents(
    @Query() query: ListTribunalJudiciairePresidentsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleReader,
  ): Promise<ListedTribunalJudiciairePresidentsDto> {
    return this.veilleDesPostes.listTribunalJudiciairePresidents({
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

  @Get('/juridictions/:juridictionId/candidatures')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedVivierDto })
  listVivierOfJuridiction(
    @Param('juridictionId') juridictionId: string,
    @Query() query: ListVivierDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedVivierDto> {
    return this.veilleDesPostes.listVivierOfJuridiction({
      juridictionId,
      magistratStatuses: query.magistratStatuses ?? [],
      pagination,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/juridictions/:juridictionId/candidatures.xlsx')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listVivierOfJuridictionAsExcel(
    @Param('juridictionId') juridictionId: string,
    @Query() query: ListVivierDto,
  ): Promise<StreamableFile> {
    return this.veilleDesPostes.listVivierOfJuridictionAsExcel({
      juridictionId,
      magistratStatuses: query.magistratStatuses ?? [],
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/cour-de-cassation/:position/candidatures')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ApiParam({ enum: COUR_DE_CASSATION_POSITIONS, name: 'position' })
  @ZodResponse({ status: HttpStatus.OK, type: ListedVivierDto })
  listVivierOfCourDeCassation(
    @Param(
      'position',
      new ParseEnumPipe(COUR_DE_CASSATION_POSITION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    position: CourDeCassationPosition,
    @Query() query: ListVivierOfCourDeCassationDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedVivierDto> {
    return this.veilleDesPostes.listVivierOfCourDeCassation({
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
  @ApiParam({ enum: COUR_DE_CASSATION_POSITIONS, name: 'position' })
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listVivierOfCourDeCassationAsExcel(
    @Param(
      'position',
      new ParseEnumPipe(COUR_DE_CASSATION_POSITION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    position: CourDeCassationPosition,
    @Query() query: ListVivierOfCourDeCassationDto,
  ): Promise<StreamableFile> {
    return this.veilleDesPostes.listVivierOfCourDeCassationAsExcel({
      chamber: query.chamber ?? null,
      magistratStatuses: query.magistratStatuses ?? [],
      position,
      profiledPostId: query.profiledPostId ?? null,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/juridictions/:juridictionId/commentaire')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPositionCommentDto })
  findJuridictionComment(
    @AuthedUser() reader: VeilleReader,
    @Param('juridictionId') juridictionId: string,
  ): Promise<FoundPositionCommentDto> {
    return this.veilleDesPostes.findJuridictionComment({ juridictionId, reader });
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

  @Put('/juridictions/:juridictionId/commentaire')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writeJuridictionComment(
    @AuthedUserId() authorId: string,
    @Param('juridictionId') juridictionId: string,
    @Body() { comment }: WritePositionCommentDto,
  ): Promise<void> {
    await this.veilleDesPostes.writeJuridictionComment({ authorId, comment, juridictionId });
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
