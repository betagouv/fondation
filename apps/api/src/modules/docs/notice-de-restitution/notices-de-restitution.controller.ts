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
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiProduces, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { createdDocument, LogAction, noticeDeRestitutionOfRoute } from '../../action-log';
import { ApiPaginated, Pagination, QueryPagination } from '../../framework/pagination';
import { AuthedUser, HasRole } from '../../simple-auth';
import { FoundOrdresDuJourDto } from '../shared/infrastructure/finders/ordre-du-jour.finder';

import {
  CreatedNoticeDeRestitutionDto,
  CreateOrUpdateNoticeDeRestitutionDto,
  RestituerNoticeDeRestitutionDto,
} from './infrastructure/notices-de-restitution.dto';
import { NoticesDeRestitutionFilter } from './infrastructure/notices-de-restitution.filter';
import { DetailedNoticeDeRestitutionMetadataDto } from './infrastructure/queries/details-notice-de-restitution-metadata.query';
import { DetailedNoticeDeRestitutionPdfDocumentDto } from './infrastructure/queries/details-notice-de-restitution-pdf-document.query';
import { ListedNoticesDeRestitutionRestitueesDto } from './infrastructure/queries/list-notices-de-restitution-restituees.query';
import { ListedNoticesDeRestitutionToRestituerDto } from './infrastructure/queries/list-notices-de-restitution-to-restituer.query';
import { NoticesDeRestitutionService } from './notices-de-restitution.service';

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(NoticesDeRestitutionFilter)
export class NoticesDeRestitutionController {
  constructor(private readonly noticesDeRestitution: NoticesDeRestitutionService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution/ordres-du-jour')
  @ApiQuery({ name: 'ignore', required: false, type: 'string', format: 'uuid' })
  @ZodResponse({ status: HttpStatus.OK, type: FoundOrdresDuJourDto })
  listNoticeDeRestitutionOrdresDuJour(
    @Query('ignore', new ParseUUIDPipe({ optional: true }))
    ignoreNoticeDeRestitutionId: string | undefined,
  ): Promise<FoundOrdresDuJourDto> {
    return this.noticesDeRestitution.findNoticeDeRestitutionOrdresDuJour({ ignoreNoticeDeRestitutionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution/:noticeDeRestitutionId.html')
  @ApiProduces('text/html')
  @ApiResponse({ content: { 'text/html': {} } })
  generateNoticeDeRestitutionHtml(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
  ): Promise<string> {
    return this.noticesDeRestitution.findNoticeDeRestitutionDocument({ id: noticeDeRestitutionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/notices-de-restitution/:noticeDeRestitutionId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', noticeDeRestitutionOfRoute)
  validateNoticeDeRestitution(
    @Param('noticeDeRestitutionId', ParseUUIDPipe) noticeDeRestitutionId: string,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.noticesDeRestitution.validateNoticeDeRestitution({
      id: noticeDeRestitutionId,
      validatorId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution/restituees')
  @ApiPaginated()
  @ZodResponse({ type: ListedNoticesDeRestitutionRestitueesDto, status: HttpStatus.OK })
  listNoticesDeRestitutionRestituees(
    @QueryPagination() pagination: Pagination,
  ): Promise<ListedNoticesDeRestitutionRestitueesDto> {
    return this.noticesDeRestitution.listNoticesDeRestitutionRestituees({ pagination });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution/:noticeDeRestitutionId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedNoticeDeRestitutionMetadataDto,
  })
  detailsNoticeDeRestitutionMetadata(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
  ): Promise<DetailedNoticeDeRestitutionMetadataDto> {
    return this.noticesDeRestitution.detailsNoticeDeRestitutionMetadata({ id: noticeDeRestitutionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/notices-de-restitution')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CreatedNoticeDeRestitutionDto,
  })
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CREATED', createdDocument('NOTICE_DE_RESTITUTION'))
  createNoticeDeRestitution(
    @Body() body: CreateOrUpdateNoticeDeRestitutionDto,
    @AuthedUser() user: { id: string },
  ): Promise<CreatedNoticeDeRestitutionDto> {
    return this.noticesDeRestitution.createNoticeDeRestitution({ ...body, authorId: user.id });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/notices-de-restitution/:noticeDeRestitutionId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_METADATA_UPDATED', noticeDeRestitutionOfRoute)
  updateNoticeDeRestitution(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
    @Body() body: CreateOrUpdateNoticeDeRestitutionDto,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.noticesDeRestitution.updateNoticeDeRestitution({
      ...body,
      id: noticeDeRestitutionId,
      authorId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution/:noticeDeRestitutionId/url')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedNoticeDeRestitutionPdfDocumentDto,
  })
  detailsNoticeDeRestitutionPdfDocument(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
  ): Promise<DetailedNoticeDeRestitutionPdfDocumentDto> {
    return this.noticesDeRestitution.detailsNoticeDeRestitutionPdfDocument({ id: noticeDeRestitutionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/notices-de-restitution/:noticeDeRestitutionId/html')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    requestBody: {
      content: {
        'multipart/form-data': {
          encoding: { html: { contentType: 'text/html' } },
          schema: { type: 'object', properties: { html: { type: 'string', format: 'binary' } } },
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('html', {
      limits: { fileSize: 5_242_880 /* 5Mo */ },
      fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'text/html'),
    }),
  )
  @LogAction('DOCUMENT_CONTENT_UPDATED', noticeDeRestitutionOfRoute)
  updateNoticeDeRestitutionHtml(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
    @UploadedFile() file: Express.Multer.File,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.noticesDeRestitution.updateNoticeDeRestitutionHtml({
      authorId: user.id,
      html: file.buffer,
      id: noticeDeRestitutionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/notices-de-restitution/:noticeDeRestitutionId/document')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', noticeDeRestitutionOfRoute)
  resetNoticeDeRestitutionDocument(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.noticesDeRestitution.resetNoticeDeRestitutionDocument({
      authorId: user.id,
      id: noticeDeRestitutionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/notices-de-restitution/:noticeDeRestitutionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  // a notice has no session to read before it goes
  @LogAction('DOCUMENT_DELETED', noticeDeRestitutionOfRoute)
  deleteNoticeDeRestitution(@Param('noticeDeRestitutionId') noticeDeRestitutionId: string): Promise<void> {
    return this.noticesDeRestitution.deleteNoticeDeRestitution({ id: noticeDeRestitutionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/notices-de-restitution')
  @ZodResponse({ type: ListedNoticesDeRestitutionToRestituerDto, status: HttpStatus.OK })
  listNoticesDeRestitutionToRestituer(): Promise<ListedNoticesDeRestitutionToRestituerDto> {
    return this.noticesDeRestitution.listNoticesDeRestitutionToRestituer();
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/notices-de-restitution/:noticeDeRestitutionId/restitution')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('NOTICE_DE_RESTITUTION_RESTITUEE', noticeDeRestitutionOfRoute)
  restituerNoticeDeRestitution(
    @Param('noticeDeRestitutionId') noticeDeRestitutionId: string,
    @Body() body: RestituerNoticeDeRestitutionDto,
    @AuthedUser() user: { id: string },
  ): Promise<void> {
    return this.noticesDeRestitution.restituerNoticeDeRestitution({
      id: noticeDeRestitutionId,
      endTime: body.endTime,
      restitutionAuthorId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/notices-de-restitution/:noticeDeRestitutionId/restitution')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancelRestitution(@Param('noticeDeRestitutionId') noticeDeRestitutionId: string): Promise<void> {
    return this.noticesDeRestitution.cancelRestitution({ id: noticeDeRestitutionId });
  }
}
