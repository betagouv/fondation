import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';
import z from 'zod';

import { DateOnly } from '../../utils/date-only';
import { appelOfRoute, createdAppel, LogAction, when } from '../action-log';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  type Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import { TARGET_JURIDICTION_TYPES } from './domain/appel-a-candidatures';
import { signsDocument } from './domain/appel-a-candidatures-attachments';
import { CANDIDATURE_ATTACHMENT_FORMATS } from './domain/candidature-attachment';
import {
  AddAppelACandidaturesAttachmentsDto,
  ChangeAppelACandidaturesDocumentDestinatairesDto,
  CreateAppelACandidaturesDto,
  CreatedAppelACandidaturesDto,
  GenerateAppelACandidaturesDocumentDto,
  ListAppelsACandidaturesDto,
  PublishAppelACandidaturesDto,
  UpdateAppelACandidaturesDocumentDto,
  UpdateAppelACandidaturesDto,
} from './infrastructure/appel-a-candidatures.dto';
import { AppelsACandidaturesFilter } from './infrastructure/appels-a-candidatures.filter';
import { ListCandidaturesDto, WriteCandidatureSgCommentDto } from './infrastructure/candidature.dto';
import { editedContentOf } from './infrastructure/document/appel-a-candidatures-document.html';
import { FoundAppelACandidaturesDocumentDto } from './infrastructure/queries/find-appel-a-candidatures-document.query';
import { FoundAppelACandidaturesFormDto } from './infrastructure/queries/find-appel-a-candidatures-form.query';
import { FoundAppelACandidaturesDto } from './infrastructure/queries/find-appel-a-candidatures.query';
import { FoundCandidatureDto } from './infrastructure/queries/find-candidature.query';
import { ListedAppelACandidaturesAttachmentsDto } from './infrastructure/queries/list-appel-a-candidatures-attachments.query';
import { ListedAppelACandidaturesPostesDto } from './infrastructure/queries/list-appel-a-candidatures-postes.query';
import { ListedAppelsACandidaturesDto } from './infrastructure/queries/list-appels-a-candidatures.query';
import { ListedCandidaturesDto } from './infrastructure/queries/list-candidatures.query';
import { OpenedAppelACandidaturesAttachmentDto } from './infrastructure/queries/open-appel-a-candidatures-attachment.query';

const ATTACHMENT_MIME_TYPES = CANDIDATURE_ATTACHMENT_FORMATS.map((format) => FILE_MIME_TYPES[format]);

function dateOf(date: string | null | undefined): DateOnly | null {
  return date ? DateOnly.fromString(date, 'yyyy-MM-dd') : null;
}

function documentMetadataOf(
  body: GenerateAppelACandidaturesDocumentDto | UpdateAppelACandidaturesDocumentDto,
) {
  return {
    date: DateOnly.fromString(body.date, 'yyyy-MM-dd'),
    deadline: dateOf(body.deadline),
    precisions: body.precisions ?? [],
    publishedOn: dateOf(body.publishedOn),
    signataire: body.signataire ?? null,
  };
}

function isSignedDocument(body: unknown): boolean {
  return signsDocument((body as Multipart<typeof AddAppelACandidaturesAttachmentsDto>).form.type);
}

function metadataOf(body: CreateAppelACandidaturesDto | UpdateAppelACandidaturesDto) {
  return {
    comment: body.comment ?? null,
    deadline: dateOf(body.deadline),
    lignesDirectricesDeGestionAdaptations: body.lignesDirectricesDeGestionAdaptations ?? [],
    publishedOn: dateOf(body.publishedOn),
    targetJuridictions: body.targetJuridictions ?? [],
    targetJuridictionTypes: body.targetJuridictionTypes ?? [],
    targetPostes: (body.targetPostes ?? []).map((line) => ({
      ...line,
      chambre: line.chambre ?? null,
      id: line.id ?? null,
      posteProfileId: line.posteProfileId,
      precision: line.precision ?? null,
    })),
    type: body.type,
  };
}

@ApiTags('Appels a candidatures')
@UseInterceptors(AppelsACandidaturesFilter)
@Controller('/api/appels-a-candidatures/v1')
export class AppelsACandidaturesController {
  constructor(private readonly appelsACandidatures: AppelsACandidaturesService) {}

  @Post()
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.CREATED, type: CreatedAppelACandidaturesDto })
  @LogAction('APPEL_A_CANDIDATURES_CREATED', createdAppel)
  createAppelACandidatures(
    @AuthedUserId() authorId: string,
    @Body() body: CreateAppelACandidaturesDto,
  ): Promise<CreatedAppelACandidaturesDto> {
    return this.appelsACandidatures.createAppelACandidatures({
      ...metadataOf(body),
      authorId,
      // both types by default for a new appel only: an update without them is refused rather than widened
      targetJuridictionTypes: body.targetJuridictionTypes ?? TARGET_JURIDICTION_TYPES,
    });
  }

  /** the appels that name the poste and the veille des postes keep it */
  @Post('/postes-profiles/:posteProfileId/withdrawal')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdrawPosteProfile(
    @AuthedUserId() authorId: string,
    @Param('posteProfileId', ParseUUIDPipe) posteProfileId: string,
  ): Promise<void> {
    await this.appelsACandidatures.withdrawPosteProfile({ authorId, id: posteProfileId });
  }

  @Delete('/postes-profiles/:posteProfileId/withdrawal')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async restorePosteProfile(@Param('posteProfileId', ParseUUIDPipe) posteProfileId: string): Promise<void> {
    await this.appelsACandidatures.restorePosteProfile({ id: posteProfileId });
  }

  @Delete('/:appelId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DELETED', appelOfRoute)
  async deleteAppelACandidatures(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
  ): Promise<void> {
    await this.appelsACandidatures.deleteAppelACandidatures({ actor, id: appelId });
  }

  @Get('/form')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundAppelACandidaturesFormDto })
  findAppelACandidaturesForm(): Promise<FoundAppelACandidaturesFormDto> {
    return this.appelsACandidatures.findAppelACandidaturesForm();
  }

  @Get()
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedAppelsACandidaturesDto })
  listAppelsACandidatures(
    @AuthedUser() actor: { isAdmin: boolean },
    @Query() query: ListAppelsACandidaturesDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedAppelsACandidaturesDto> {
    return this.appelsACandidatures.listAppelsACandidatures({
      actor,
      pagination,
      period: query.period,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses ?? [],
      types: query.types ?? [],
      years: query.years ?? [],
    });
  }

  @Get('/:appelId')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundAppelACandidaturesDto })
  findAppelACandidatures(
    @AuthedUser() actor: { isAdmin: boolean },
    // an address typed by hand finds no appel rather than a malformed request
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
  ): Promise<FoundAppelACandidaturesDto> {
    return this.appelsACandidatures.findAppelACandidatures({ actor, id: appelId });
  }

  @Get('/:appelId/candidatures')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedCandidaturesDto })
  listCandidatures(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Query() query: ListCandidaturesDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedCandidaturesDto> {
    return this.appelsACandidatures.listCandidatures({
      appelId,
      pagination,
      posteId: query.posteId,
      status: query.status,
    });
  }

  @Get('/:appelId/candidatures.xlsx')
  @HasRole('SECRETARIAT_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listCandidaturesAsExcel(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
  ): Promise<StreamableFile> {
    return this.appelsACandidatures.listCandidaturesAsExcel({ appelId });
  }

  @Get('/:appelId/candidatures/:candidatureId')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundCandidatureDto })
  findCandidature(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('candidatureId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    candidatureId: string,
  ): Promise<FoundCandidatureDto> {
    return this.appelsACandidatures.findCandidature({ appelId, candidatureId });
  }

  @Put('/:appelId/candidatures/:candidatureId/sg-comment')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CANDIDATURE_SG_COMMENT_DEFINED', appelOfRoute)
  async writeCandidatureSgComment(
    @AuthedUserId() authorId: string,
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('candidatureId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    candidatureId: string,
    @Body() { comment }: WriteCandidatureSgCommentDto,
  ): Promise<void> {
    await this.appelsACandidatures.writeCandidatureSgComment({
      appelId,
      authorId,
      candidatureId,
      comment,
    });
  }

  @Get('/:appelId/candidatures/:candidatureId/attachment')
  @HasRole('SECRETARIAT_GENERAL')
  @ApiProduces(...ATTACHMENT_MIME_TYPES)
  @ApiResponse({
    content: Object.fromEntries(ATTACHMENT_MIME_TYPES.map((type) => [type, {}])),
    description: 'The file under the name the candidature gives it, 404 for a candidature without any',
    status: HttpStatus.OK,
  })
  findCandidatureAttachment(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('candidatureId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    candidatureId: string,
  ): Promise<StreamableFile> {
    return this.appelsACandidatures.findCandidatureAttachment({ appelId, candidatureId });
  }

  @Get('/:appelId/attachments')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedAppelACandidaturesAttachmentsDto })
  listAppelACandidaturesAttachments(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<ListedAppelACandidaturesAttachmentsDto> {
    return this.appelsACandidatures.listAppelACandidaturesAttachments({ actor, appelId });
  }

  @Put('/:appelId/attachments')
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) => {
      // the pipes run after the upload: the appel id is checked here before the file reaches the storage
      const { appelId } = request.params;
      if (!z.guid().safeParse(appelId).success) throw new BadRequestException();

      return `appels-a-candidatures/${appelId}/${id}.${FILE_EXTENSIONS[mimetype]}`;
    },
    schema: AddAppelACandidaturesAttachmentsDto,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED', when((body) => !isSignedDocument(body), appelOfRoute))
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_SIGNED', when(isSignedDocument, appelOfRoute))
  async addAppelACandidaturesAttachments(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Body() { files, form }: Multipart<typeof AddAppelACandidaturesAttachmentsDto>,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.appelsACandidatures.addAppelACandidaturesAttachments({
      actor,
      appelId,
      files,
      replacedFileId: form.replacedFileId ?? null,
      type: form.type,
    });
  }

  /** @warning this is a mutation: it signs a URL */
  @Get('/:appelId/attachments/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: OpenedAppelACandidaturesAttachmentDto })
  openAppelACandidaturesAttachment(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
  ): Promise<OpenedAppelACandidaturesAttachmentDto> {
    return this.appelsACandidatures.openAppelACandidaturesAttachment({ appelId, fileId });
  }

  @Delete('/:appelId/attachments/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED', appelOfRoute)
  async removeAppelACandidaturesAttachment(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.appelsACandidatures.removeAppelACandidaturesAttachment({
      actor,
      appelId,
      fileId,
      signed: false,
    });
  }

  @Delete('/:appelId/signed-document/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED', appelOfRoute)
  async removeAppelACandidaturesSignedDocument(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.appelsACandidatures.removeAppelACandidaturesAttachment({
      actor,
      appelId,
      fileId,
      signed: true,
    });
  }

  @Patch('/:appelId/attachments/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED', appelOfRoute)
  async renameAppelACandidaturesAttachment(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.appelsACandidatures.renameAppelACandidaturesAttachment({ actor, appelId, fileId, name });
  }

  @Get('/:appelId/postes')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedAppelACandidaturesPostesDto })
  listAppelACandidaturesPostes(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
  ): Promise<ListedAppelACandidaturesPostesDto> {
    return this.appelsACandidatures.listAppelACandidaturesPostes({ appelId });
  }

  @Put('/:appelId')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_UPDATED', appelOfRoute)
  async updateAppelACandidatures(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    @Body() body: UpdateAppelACandidaturesDto,
  ): Promise<void> {
    await this.appelsACandidatures.updateAppelACandidatures({ ...metadataOf(body), actor, id: appelId });
  }

  @Post('/:appelId/publication')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_PUBLISHED', appelOfRoute)
  async publishAppelACandidatures(
    @AuthedUser() actor: { id: string },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    @Body() body: PublishAppelACandidaturesDto,
  ): Promise<void> {
    await this.appelsACandidatures.publishAppelACandidatures({
      actor,
      deadline: DateOnly.fromString(body.deadline, 'yyyy-MM-dd'),
      id: appelId,
      publishedOn: DateOnly.fromString(body.publishedOn, 'yyyy-MM-dd'),
    });
  }

  @Post('/:appelId/document')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_CREATED', appelOfRoute)
  async generateAppelACandidaturesDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    @Body() body: GenerateAppelACandidaturesDocumentDto,
  ): Promise<void> {
    await this.appelsACandidatures.generateAppelACandidaturesDocument({
      ...documentMetadataOf(body),
      actor,
      appelId,
    });
  }

  @Get('/:appelId/document.html')
  @HasRole('SECRETARIAT_GENERAL')
  @ApiProduces('text/html')
  @ApiResponse({ content: { 'text/html': {} } })
  findAppelACandidaturesDocumentHtml(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
  ): Promise<string> {
    return this.appelsACandidatures.findAppelACandidaturesDocumentHtml({ appelId });
  }

  @Get('/:appelId/document')
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundAppelACandidaturesDocumentDto })
  findAppelACandidaturesDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
  ): Promise<FoundAppelACandidaturesDocumentDto> {
    return this.appelsACandidatures.findAppelACandidaturesDocument({ actor, appelId });
  }

  @Put('/:appelId/document')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED', appelOfRoute)
  async updateAppelACandidaturesDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    @Body() body: UpdateAppelACandidaturesDocumentDto,
  ): Promise<void> {
    await this.appelsACandidatures.updateAppelACandidaturesDocument({
      ...documentMetadataOf(body),
      actor,
      appelId,
    });
  }

  @Put('/:appelId/document/destinataires')
  @HasRole('SECRETARIAT_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED', appelOfRoute)
  async changeAppelACandidaturesDocumentDestinataires(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    @Body() body: ChangeAppelACandidaturesDocumentDestinatairesDto,
  ): Promise<void> {
    await this.appelsACandidatures.changeAppelACandidaturesDocumentDestinataires({
      actor,
      appelId,
      destinataires: body.destinataires.map(({ civility, fonction }) => ({ fonction, gender: civility })),
    });
  }

  /** a file since the whole page with its style outgrows a json body */
  @Put('/:appelId/document/text')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    requestBody: {
      content: {
        'multipart/form-data': {
          encoding: { html: { contentType: 'text/html' } },
          schema: { properties: { html: { format: 'binary', type: 'string' } }, type: 'object' },
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('html', {
      fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'text/html'),
      limits: { fileSize: 5_242_880 /* 5 Mo */ },
    }),
  )
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED', appelOfRoute)
  async updateAppelACandidaturesDocumentText(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
    // a file of another type is left out by the filter
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<void> {
    // going back to the generated text has its own route
    const html = file && editedContentOf(file.buffer.toString('utf8'));
    if (!html)
      throw new BadRequestException({
        validationError:
          'Le texte du document ne peut pas être vide. Pour repartir du texte généré, utilisez « Revenir au texte généré »',
      });
    await this.appelsACandidatures.updateAppelACandidaturesDocumentText({ actor, appelId, html });
  }

  @Delete('/:appelId/document/text')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED', appelOfRoute)
  async resetAppelACandidaturesDocumentText(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
  ): Promise<void> {
    await this.appelsACandidatures.updateAppelACandidaturesDocumentText({ actor, appelId, html: null });
  }

  @Post('/:appelId/document/validation')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED', appelOfRoute)
  async validateAppelACandidaturesDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
  ): Promise<void> {
    await this.appelsACandidatures.validateAppelACandidaturesDocument({ actor, appelId });
  }

  @Delete('/:appelId/document')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('APPEL_A_CANDIDATURES_DOCUMENT_DELETED', appelOfRoute)
  async deleteAppelACandidaturesDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('appelId', ParseUUIDPipe) appelId: string,
  ): Promise<void> {
    await this.appelsACandidatures.deleteAppelACandidaturesDocument({ actor, appelId });
  }
}
