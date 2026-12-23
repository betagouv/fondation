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
import { callOfRoute, createdCall, LogAction, when } from '../action-log';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  type Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import { AuthedUser, AuthedUserId, HasRole } from '../simple-auth';

import { CallsForApplicationsService } from './calls-for-applications.service';
import { APPLICATION_ATTACHMENT_FORMATS } from './domain/application-attachment';
import { TARGET_COURT_TYPES } from './domain/call-for-applications';
import { signsDocument } from './domain/call-for-applications-attachments';
import { ListApplicationsDto } from './infrastructure/application.dto';
import {
  AddCallForApplicationsAttachmentsDto,
  ChangeCallForApplicationsDocumentRecipientsDto,
  CreateCallForApplicationsDto,
  CreatedCallForApplicationsDto,
  GenerateCallForApplicationsDocumentDto,
  ListCallsForApplicationsDto,
  PublishCallForApplicationsDto,
  UpdateCallForApplicationsDocumentDto,
  UpdateCallForApplicationsDto,
} from './infrastructure/call-for-applications.dto';
import { CallsForApplicationsFilter } from './infrastructure/calls-for-applications.filter';
import { editedContentOf } from './infrastructure/document/call-for-applications-document.html';
import { FoundApplicationDto } from './infrastructure/queries/find-application.query';
import { FoundCallForApplicationsDocumentDto } from './infrastructure/queries/find-call-for-applications-document.query';
import { FoundCallForApplicationsFormDto } from './infrastructure/queries/find-call-for-applications-form.query';
import { FoundCallForApplicationsDto } from './infrastructure/queries/find-call-for-applications.query';
import { ListedApplicationsDto } from './infrastructure/queries/list-applications.query';
import { ListedCallForApplicationsAttachmentsDto } from './infrastructure/queries/list-call-for-applications-attachments.query';
import { ListedCallForApplicationsPostsDto } from './infrastructure/queries/list-call-for-applications-posts.query';
import { ListedCallsForApplicationsDto } from './infrastructure/queries/list-calls-for-applications.query';
import { OpenedCallForApplicationsAttachmentDto } from './infrastructure/queries/open-call-for-applications-attachment.query';

const ATTACHMENT_MIME_TYPES = APPLICATION_ATTACHMENT_FORMATS.map((format) => FILE_MIME_TYPES[format]);

function dateOf(date: string | null | undefined): DateOnly | null {
  return date ? DateOnly.fromString(date, 'yyyy-MM-dd') : null;
}

function documentMetadataOf(
  body: GenerateCallForApplicationsDocumentDto | UpdateCallForApplicationsDocumentDto,
) {
  return {
    date: DateOnly.fromString(body.date, 'yyyy-MM-dd'),
    deadline: dateOf(body.deadline),
    precisions: body.precisions ?? [],
    publishedOn: dateOf(body.publishedOn),
    signatory: body.signatory ?? null,
  };
}

function isSignedDocument(body: unknown): boolean {
  return signsDocument((body as Multipart<typeof AddCallForApplicationsAttachmentsDto>).form.type);
}

function metadataOf(body: CreateCallForApplicationsDto | UpdateCallForApplicationsDto) {
  return {
    comment: body.comment ?? null,
    deadline: dateOf(body.deadline),
    guidelinesAdaptations: body.guidelinesAdaptations ?? [],
    publishedOn: dateOf(body.publishedOn),
    targetCourts: body.targetCourts ?? [],
    targetCourtTypes: body.targetCourtTypes ?? [],
    targetPositions: (body.targetPositions ?? []).map((line) => ({
      ...line,
      chamber: line.chamber ?? null,
      id: line.id ?? null,
      precision: line.precision ?? null,
      profiledPostId: line.profiledPostId,
    })),
    type: body.type,
  };
}

@ApiTags('Calls for applications')
@UseInterceptors(CallsForApplicationsFilter)
@Controller('/api/calls-for-applications/v1')
export class CallsForApplicationsController {
  constructor(private readonly callsForApplications: CallsForApplicationsService) {}

  @Post()
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.CREATED, type: CreatedCallForApplicationsDto })
  @LogAction('CALL_FOR_APPLICATIONS_CREATED', createdCall)
  createCallForApplications(
    @AuthedUserId() authorId: string,
    @Body() body: CreateCallForApplicationsDto,
  ): Promise<CreatedCallForApplicationsDto> {
    return this.callsForApplications.createCallForApplications({
      ...metadataOf(body),
      authorId,
      // both types by default for a new call only: an update without them is refused rather than widened
      targetCourtTypes: body.targetCourtTypes ?? TARGET_COURT_TYPES,
    });
  }

  /** the calls that name the post and the veille keep it */
  @Post('/profiled-posts/:profiledPostId/withdrawal')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdrawProfiledPost(
    @AuthedUserId() authorId: string,
    @Param('profiledPostId', ParseUUIDPipe) profiledPostId: string,
  ): Promise<void> {
    await this.callsForApplications.withdrawProfiledPost({ authorId, id: profiledPostId });
  }

  @Delete('/profiled-posts/:profiledPostId/withdrawal')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async restoreProfiledPost(@Param('profiledPostId', ParseUUIDPipe) profiledPostId: string): Promise<void> {
    await this.callsForApplications.restoreProfiledPost({ id: profiledPostId });
  }

  @Delete('/:callId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DELETED', callOfRoute)
  async deleteCallForApplications(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
  ): Promise<void> {
    await this.callsForApplications.deleteCallForApplications({ actor, id: callId });
  }

  @Get('/form')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundCallForApplicationsFormDto })
  findCallForApplicationsForm(): Promise<FoundCallForApplicationsFormDto> {
    return this.callsForApplications.findCallForApplicationsForm();
  }

  @Get()
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedCallsForApplicationsDto })
  listCallsForApplications(
    @AuthedUser() actor: { isAdmin: boolean },
    @Query() query: ListCallsForApplicationsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedCallsForApplicationsDto> {
    return this.callsForApplications.listCallsForApplications({
      actor,
      pagination,
      period: query.period,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      statuses: query.statuses ?? [],
      types: query.types ?? [],
      years: query.years ?? [],
    });
  }

  @Get('/:callId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundCallForApplicationsDto })
  findCallForApplications(
    @AuthedUser() actor: { isAdmin: boolean },
    // an address typed by hand finds no call rather than a malformed request
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
  ): Promise<FoundCallForApplicationsDto> {
    return this.callsForApplications.findCallForApplications({ actor, id: callId });
  }

  @Get('/:callId/applications')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedApplicationsDto })
  listApplications(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Query() query: ListApplicationsDto,
    @QueryPagination({ defaultLimit: 20 }) pagination: Pagination,
  ): Promise<ListedApplicationsDto> {
    return this.callsForApplications.listApplications({
      callId,
      pagination,
      postId: query.postId,
      status: query.status,
    });
  }

  @Get('/:callId/applications.xlsx')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  listApplicationsAsExcel(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
  ): Promise<StreamableFile> {
    return this.callsForApplications.listApplicationsAsExcel({ callId });
  }

  @Get('/:callId/applications/:applicationId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundApplicationDto })
  findApplication(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('applicationId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    applicationId: string,
  ): Promise<FoundApplicationDto> {
    return this.callsForApplications.findApplication({ applicationId, callId });
  }

  @Get('/:callId/applications/:applicationId/attachment')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiProduces(...ATTACHMENT_MIME_TYPES)
  @ApiResponse({
    content: Object.fromEntries(ATTACHMENT_MIME_TYPES.map((type) => [type, {}])),
    description: 'The file under the name the application gives it, 404 for an application without any',
    status: HttpStatus.OK,
  })
  findApplicationAttachment(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('applicationId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    applicationId: string,
  ): Promise<StreamableFile> {
    return this.callsForApplications.findApplicationAttachment({ applicationId, callId });
  }

  @Get('/:callId/attachments')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedCallForApplicationsAttachmentsDto })
  listCallForApplicationsAttachments(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<ListedCallForApplicationsAttachmentsDto> {
    return this.callsForApplications.listCallForApplicationsAttachments({ actor, callId });
  }

  @Put('/:callId/attachments')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) => {
      // the pipes run after the upload: the call id is checked here before the file reaches the storage
      const { callId } = request.params;
      if (!z.guid().safeParse(callId).success) throw new BadRequestException();

      return `calls-for-applications/${callId}/${id}.${FILE_EXTENSIONS[mimetype]}`;
    },
    schema: AddCallForApplicationsAttachmentsDto,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_ATTACHMENTS_ADDED', when((body) => !isSignedDocument(body), callOfRoute))
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_SIGNED', when(isSignedDocument, callOfRoute))
  async addCallForApplicationsAttachments(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Body() { files, form }: Multipart<typeof AddCallForApplicationsAttachmentsDto>,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.callsForApplications.addCallForApplicationsAttachments({
      actor,
      callId,
      files,
      replacedFileId: form.replacedFileId ?? null,
      type: form.type,
    });
  }

  /** @warning this is a mutation: it signs a URL */
  @Get('/:callId/attachments/:fileId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: OpenedCallForApplicationsAttachmentDto })
  openCallForApplicationsAttachment(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
  ): Promise<OpenedCallForApplicationsAttachmentDto> {
    return this.callsForApplications.openCallForApplicationsAttachment({ callId, fileId });
  }

  @Delete('/:callId/attachments/:fileId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_ATTACHMENT_REMOVED', callOfRoute)
  async removeCallForApplicationsAttachment(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.callsForApplications.removeCallForApplicationsAttachment({
      actor,
      callId,
      fileId,
      signed: false,
    });
  }

  @Delete('/:callId/signed-document/:fileId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_SIGNATURE_REMOVED', callOfRoute)
  async removeCallForApplicationsSignedDocument(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
  ): Promise<void> {
    await this.callsForApplications.removeCallForApplicationsAttachment({
      actor,
      callId,
      fileId,
      signed: true,
    });
  }

  @Patch('/:callId/attachments/:fileId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_ATTACHMENT_RENAMED', callOfRoute)
  async renameCallForApplicationsAttachment(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('fileId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) fileId: string,
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.callsForApplications.renameCallForApplicationsAttachment({ actor, callId, fileId, name });
  }

  @Get('/:callId/posts')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: ListedCallForApplicationsPostsDto })
  listCallForApplicationsPosts(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
  ): Promise<ListedCallForApplicationsPostsDto> {
    return this.callsForApplications.listCallForApplicationsPosts({ callId });
  }

  @Put('/:callId')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_UPDATED', callOfRoute)
  async updateCallForApplications(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
    @Body() body: UpdateCallForApplicationsDto,
  ): Promise<void> {
    await this.callsForApplications.updateCallForApplications({ ...metadataOf(body), actor, id: callId });
  }

  @Post('/:callId/publication')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_PUBLISHED', callOfRoute)
  async publishCallForApplications(
    @AuthedUser() actor: { id: string },
    @Param('callId', ParseUUIDPipe) callId: string,
    @Body() body: PublishCallForApplicationsDto,
  ): Promise<void> {
    await this.callsForApplications.publishCallForApplications({
      actor,
      deadline: DateOnly.fromString(body.deadline, 'yyyy-MM-dd'),
      id: callId,
      publishedOn: DateOnly.fromString(body.publishedOn, 'yyyy-MM-dd'),
    });
  }

  @Post('/:callId/document')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_CREATED', callOfRoute)
  async generateCallForApplicationsDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
    @Body() body: GenerateCallForApplicationsDocumentDto,
  ): Promise<void> {
    await this.callsForApplications.generateCallForApplicationsDocument({
      ...documentMetadataOf(body),
      actor,
      callId,
    });
  }

  @Get('/:callId/document.html')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiProduces('text/html')
  @ApiResponse({ content: { 'text/html': {} } })
  findCallForApplicationsDocumentHtml(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
  ): Promise<string> {
    return this.callsForApplications.findCallForApplicationsDocumentHtml({ callId });
  }

  @Get('/:callId/document')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ZodResponse({ status: HttpStatus.OK, type: FoundCallForApplicationsDocumentDto })
  findCallForApplicationsDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
  ): Promise<FoundCallForApplicationsDocumentDto> {
    return this.callsForApplications.findCallForApplicationsDocument({ actor, callId });
  }

  @Put('/:callId/document')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_METADATA_UPDATED', callOfRoute)
  async updateCallForApplicationsDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
    @Body() body: UpdateCallForApplicationsDocumentDto,
  ): Promise<void> {
    await this.callsForApplications.updateCallForApplicationsDocument({
      ...documentMetadataOf(body),
      actor,
      callId,
    });
  }

  @Put('/:callId/document/recipients')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_METADATA_UPDATED', callOfRoute)
  async changeCallForApplicationsDocumentRecipients(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
    @Body() body: ChangeCallForApplicationsDocumentRecipientsDto,
  ): Promise<void> {
    await this.callsForApplications.changeCallForApplicationsDocumentRecipients({
      actor,
      callId,
      recipients: body.recipients.map(({ civility, office }) => ({ gender: civility, office })),
    });
  }

  /** a file since the whole page with its style outgrows a json body */
  @Put('/:callId/document/text')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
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
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_CONTENT_UPDATED', callOfRoute)
  async updateCallForApplicationsDocumentText(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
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
    await this.callsForApplications.updateCallForApplicationsDocumentText({ actor, callId, html });
  }

  @Delete('/:callId/document/text')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_CONTENT_UPDATED', callOfRoute)
  async resetCallForApplicationsDocumentText(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
  ): Promise<void> {
    await this.callsForApplications.updateCallForApplicationsDocumentText({ actor, callId, html: null });
  }

  @Post('/:callId/document/validation')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_VALIDATED', callOfRoute)
  async validateCallForApplicationsDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
  ): Promise<void> {
    await this.callsForApplications.validateCallForApplicationsDocument({ actor, callId });
  }

  @Delete('/:callId/document')
  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('CALL_FOR_APPLICATIONS_DOCUMENT_DELETED', callOfRoute)
  async deleteCallForApplicationsDocument(
    @AuthedUser() actor: { id: string; isAdmin: boolean },
    @Param('callId', ParseUUIDPipe) callId: string,
  ): Promise<void> {
    await this.callsForApplications.deleteCallForApplicationsDocument({ actor, callId });
  }
}
