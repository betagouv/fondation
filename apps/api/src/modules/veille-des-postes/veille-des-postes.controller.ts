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
} from '../appels-a-candidatures/infrastructure/queries/list-vivier.query';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  type Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import { ParseInt32Pipe } from '../framework/pipes';
import {
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../shared/cour-de-cassation-fonction.enum';
import { CSM_READER_ROLES } from '../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import type { VeilleDesPostesReader } from './domain/veille-des-postes-reader';
import { WritePosteCommentDto } from './infrastructure/dtos/poste-comment.dto';
import { DeclareVacancePosteDto } from './infrastructure/dtos/vacance-poste.dto';
import {
  ListMagistratsCourDeCassationDto,
  ListPremiersPresidentsCourDAppelDto,
  ListPresidentsTribunalJudiciaireDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import { FoundPosteCommentDto } from './infrastructure/queries/find-poste-comment.query';
import { FoundVacancePosteDto } from './infrastructure/queries/find-vacance-poste.query';
import { ListedMagistratsCourDeCassationDto } from './infrastructure/queries/list-magistrats-cour-de-cassation.query';
import { ListedPremiersPresidentsCourDAppelDto } from './infrastructure/queries/list-premiers-presidents-cour-d-appel.query';
import { ListedPresidentsTribunalJudiciaireDto } from './infrastructure/queries/list-presidents-tribunal-judiciaire.query';
import { OpenedVacancePosteAttachmentDto } from './infrastructure/queries/open-vacance-poste-attachment.query';
import { VeilleDesPostesFilter } from './infrastructure/veille-des-postes.filter';
import { VeilleDesPostesService } from './veille-des-postes.service';

const COUR_DE_CASSATION_FONCTION_ENUM = Object.fromEntries(
  COUR_DE_CASSATION_FONCTIONS.map((fonction) => [fonction, fonction]),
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedPremiersPresidentsCourDAppelDto })
  listPremiersPresidentsCourDAppel(
    @Query() query: ListPremiersPresidentsCourDAppelDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleDesPostesReader,
  ): Promise<ListedPremiersPresidentsCourDAppelDto> {
    return this.veilleDesPostes.listPremiersPresidentsCourDAppel({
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedMagistratsCourDeCassationDto })
  listMagistratsCourDeCassation(
    @Query() query: ListMagistratsCourDeCassationDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleDesPostesReader,
  ): Promise<ListedMagistratsCourDeCassationDto> {
    return this.veilleDesPostes.listMagistratsCourDeCassation({
      alerts: query.alerts ?? [],
      deadlines: query.deadlines ?? [],
      fonctions: query.fonctions ?? [],
      pagination,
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
  @ZodResponse({ status: HttpStatus.OK, type: ListedPresidentsTribunalJudiciaireDto })
  listPresidentsTribunalJudiciaire(
    @Query() query: ListPresidentsTribunalJudiciaireDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
    @AuthedUser() reader: VeilleDesPostesReader,
  ): Promise<ListedPresidentsTribunalJudiciaireDto> {
    return this.veilleDesPostes.listPresidentsTribunalJudiciaire({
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

  @Put('/magistrats/:magistratId/postes/:posteId/vacance')
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) =>
      `veille-des-postes/${request.params.magistratId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: DeclareVacancePosteDto,
  })
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async declareVacancePoste(
    @AuthedUserId() authorId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
    @Body() { files, form }: Multipart<typeof DeclareVacancePosteDto>,
  ): Promise<void> {
    await this.veilleDesPostes.declareVacancePoste({
      authorId,
      files: files ?? [],
      magistratId,
      posteId,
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

  @Get('/cour-de-cassation/:fonction/candidatures')
  @HasRole(...CSM_READER_ROLES)
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ApiParam({ enum: COUR_DE_CASSATION_FONCTIONS, name: 'fonction' })
  @ZodResponse({ status: HttpStatus.OK, type: ListedVivierDto })
  listVivierOfCourDeCassation(
    @Param(
      'fonction',
      new ParseEnumPipe(COUR_DE_CASSATION_FONCTION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    fonction: CourDeCassationFonction,
    @Query() query: ListVivierOfCourDeCassationDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedVivierDto> {
    return this.veilleDesPostes.listVivierOfCourDeCassation({
      chambre: query.chambre ?? null,
      fonction,
      magistratStatuses: query.magistratStatuses ?? [],
      pagination,
      posteProfileId: query.posteProfileId ?? null,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/cour-de-cassation/:fonction/candidatures.xlsx')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiParam({ enum: COUR_DE_CASSATION_FONCTIONS, name: 'fonction' })
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listVivierOfCourDeCassationAsExcel(
    @Param(
      'fonction',
      new ParseEnumPipe(COUR_DE_CASSATION_FONCTION_ENUM, { errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    fonction: CourDeCassationFonction,
    @Query() query: ListVivierOfCourDeCassationDto,
  ): Promise<StreamableFile> {
    return this.veilleDesPostes.listVivierOfCourDeCassationAsExcel({
      chambre: query.chambre ?? null,
      fonction,
      magistratStatuses: query.magistratStatuses ?? [],
      posteProfileId: query.posteProfileId ?? null,
      search: query.search,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
    });
  }

  @Get('/juridictions/:juridictionId/commentaire')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPosteCommentDto })
  findJuridictionComment(
    @AuthedUser() reader: VeilleDesPostesReader,
    @Param('juridictionId') juridictionId: string,
  ): Promise<FoundPosteCommentDto> {
    return this.veilleDesPostes.findJuridictionComment({ juridictionId, reader });
  }

  @Get('/magistrats/:magistratId/postes/:posteId/commentaire')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundPosteCommentDto })
  findPosteComment(
    @AuthedUser() reader: VeilleDesPostesReader,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
  ): Promise<FoundPosteCommentDto> {
    return this.veilleDesPostes.findPosteComment({ magistratId, posteId, reader });
  }

  @Get('/magistrats/:magistratId/postes/:posteId/vacance')
  @HasRole(...CSM_READER_ROLES)
  @ZodResponse({ status: HttpStatus.OK, type: FoundVacancePosteDto })
  findVacancePoste(
    @AuthedUser() reader: VeilleDesPostesReader,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
  ): Promise<FoundVacancePosteDto> {
    return this.veilleDesPostes.findVacancePoste({ magistratId, posteId, reader });
  }

  /** @warning this is a mutation: it signs a URL */
  @Get('/magistrats/:magistratId/postes/:posteId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: OpenedVacancePosteAttachmentDto })
  openVacancePosteAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
  ): Promise<OpenedVacancePosteAttachmentDto> {
    return this.veilleDesPostes.openVacancePosteAttachment({ fileId, magistratId, posteId });
  }

  @Delete('/magistrats/:magistratId/postes/:posteId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeVacancePosteAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
  ): Promise<void> {
    await this.veilleDesPostes.removeVacancePosteAttachment({ fileId, magistratId, posteId });
  }

  @Patch('/magistrats/:magistratId/postes/:posteId/vacance/pieces-jointes/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async renameVacancePosteAttachment(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.veilleDesPostes.renameVacancePosteAttachment({ fileId, magistratId, name, posteId });
  }

  @Delete('/magistrats/:magistratId/postes/:posteId/vacance')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdrawVacancePoste(
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
  ): Promise<void> {
    await this.veilleDesPostes.withdrawVacancePoste({ magistratId, posteId });
  }

  @Put('/juridictions/:juridictionId/commentaire')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writeJuridictionComment(
    @AuthedUserId() authorId: string,
    @Param('juridictionId') juridictionId: string,
    @Body() { comment }: WritePosteCommentDto,
  ): Promise<void> {
    await this.veilleDesPostes.writeJuridictionComment({ authorId, comment, juridictionId });
  }

  @Put('/magistrats/:magistratId/postes/:posteId/commentaire')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async writePosteComment(
    @AuthedUserId() authorId: string,
    @Param('magistratId', ParseUUIDPipe) magistratId: string,
    @Param('posteId', ParseInt32Pipe) posteId: number,
    @Body() { comment }: WritePosteCommentDto,
  ): Promise<void> {
    await this.veilleDesPostes.writePosteComment({ authorId, comment, magistratId, posteId });
  }
}
