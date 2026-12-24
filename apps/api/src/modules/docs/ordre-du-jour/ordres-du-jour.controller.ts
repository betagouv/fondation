import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  StreamableFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { createdDocument, documentOfRoute, LogAction } from '../../action-log';
import { FILE_MIME_TYPES } from '../../framework/files';
import { ParseBigIntPipe } from '../../framework/pipes';
import { AuthedUser, HasRole } from '../../simple-auth';

import {
  CreatedOrdreDuJourDto,
  CreateOrUpdateOrdreDuJourDto,
  EditOrdreDuJourFileBlockDto,
  UpdateOrdreDuJourFilesDto,
  UpdateOrdreDuJourMetadataDto,
} from './infrastructure/ordres-du-jour.dto';
import { OrdresDuJourFilter } from './infrastructure/ordres-du-jour.filter';
import { DetailedOrdreDuJourDocumentBlocksDto } from './infrastructure/queries/details-ordre-du-jour-document-blocks.query';
import { DetailedOrdreDuJourFilesDto } from './infrastructure/queries/details-ordre-du-jour-files.query';
import { DetailedOrdreDuJourMetadata } from './infrastructure/queries/details-ordre-du-jour-metadata.query';
import { DetailedSessionOrdreDuJour } from './infrastructure/queries/details-session-ordre-du-jour.query';
import { OrdresDuJourService } from './ordres-du-jour.service';

const ORDRE_DU_JOUR_OF_ROUTE = documentOfRoute('ORDRE_DU_JOUR', 'ordreDuJourId');

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(OrdresDuJourFilter)
export class OrdresDuJourController {
  constructor(private readonly ordresDuJour: OrdresDuJourService) {}

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/sessions/:sessionId/ordres-du-jour')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: CreatedOrdreDuJourDto, status: HttpStatus.CREATED })
  @LogAction('DOCUMENT_CREATED', createdDocument('ORDRE_DU_JOUR'))
  createOrdreDuJour(
    @AuthedUser() authUser: { id: string },
    @Param('sessionId') sessionId: string,
    @Body() body: CreateOrUpdateOrdreDuJourDto,
  ): Promise<CreatedOrdreDuJourDto> {
    return this.ordresDuJour.createOrdreDuJour({
      sessionId,
      date: body.date,
      authorId: authUser.id,
      chairmanId: body.chairmanId,
      nominationFileIds: body.nominationFileIds,
      sessionMeetingDate: body.sessionMeetingDate,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/ordres-du-jour/:ordreDuJourId/metadata')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_METADATA_UPDATED', ORDRE_DU_JOUR_OF_ROUTE)
  updateOrdreDuJourMetadata(
    @Param('ordreDuJourId') ordreDuJourId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: UpdateOrdreDuJourMetadataDto,
  ): Promise<void> {
    return this.ordresDuJour.updateOrdreDuJourMetadata({
      ordreDuJourId,
      date: body.date,
      authorId: authUser.id,
      chairmanId: body.chairmanId,
      sessionMeetingDate: body.sessionMeetingDate,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/ordres-du-jour/:ordreDuJourId/files')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('ORDRE_DU_JOUR_FILES_UPDATED', ORDRE_DU_JOUR_OF_ROUTE)
  updateOrdreDuJourFiles(
    @Param('ordreDuJourId') ordreDuJourId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: UpdateOrdreDuJourFilesDto,
  ): Promise<void> {
    return this.ordresDuJour.updateOrdreDuJourFiles({
      ordreDuJourId,
      authorId: authUser.id,
      nominationFileIds: body.nominationFileIds,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/sessions/:sessionId/ordres-du-jour/:ordreDuJourId')
  @ZodResponse({ type: DetailedSessionOrdreDuJour, status: HttpStatus.OK })
  detailsSessionOrdreDuJour(
    @Param('sessionId') sessionId: string,
    @Param('ordreDuJourId') ordreDuJourId: string,
  ): Promise<DetailedSessionOrdreDuJour> {
    return this.ordresDuJour.detailsSessionOrdreDuJour({ sessionId, ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/ordres-du-jour/:ordreDuJourId.html')
  @ApiProduces('text/html')
  @ApiOkResponse({ content: { 'text/html': {} } })
  @Header('content-type', 'text/html')
  generateOrdreDuJourHtml(@Param('ordreDuJourId') ordreDuJourId: string): Promise<string> {
    return this.ordresDuJour.getOrCreateOrdreDuJourDocument({ id: ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/ordres-du-jour/:ordreDuJourId.pdf')
  @ApiOkResponse({ content: { [FILE_MIME_TYPES.pdf]: {} } })
  generateOrdreDuJourPdf(@Param('ordreDuJourId') ordreDuJourId: string): Promise<StreamableFile> {
    return this.ordresDuJour.getOrCreateOrdreDuJourDocumentPdf({ id: ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/ordres-du-jour/:ordreDuJourId')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedOrdreDuJourMetadata })
  detailsOrdreDuJourMetadata(
    @Param('ordreDuJourId') ordreDuJourId: string,
  ): Promise<DetailedOrdreDuJourMetadata> {
    return this.ordresDuJour.detailsOrdreDuJourMetadata({ ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/ordres-du-jour/:ordreDuJourId/files')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedOrdreDuJourFilesDto })
  detailsOrdreDuJourFiles(
    @Param('ordreDuJourId') ordreDuJourId: string,
  ): Promise<DetailedOrdreDuJourFilesDto> {
    return this.ordresDuJour.detailsOrdreDuJourFiles({ ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/ordres-du-jour/:ordreDuJourId/blocks')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedOrdreDuJourDocumentBlocksDto })
  detailsOrdreDuJourDocumentBlocks(
    @Param('ordreDuJourId') ordreDuJourId: string,
  ): Promise<DetailedOrdreDuJourDocumentBlocksDto> {
    return this.ordresDuJour.detailsOrdreDuJourDocumentBlocks({ ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/ordres-du-jour/:ordreDuJourId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'nominationFileId', type: 'string', format: 'int64' })
  @LogAction('DOCUMENT_CONTENT_UPDATED', ORDRE_DU_JOUR_OF_ROUTE)
  editOrdreDuJourFileBlock(
    @AuthedUser() authUser: { id: string },
    @Param('ordreDuJourId') ordreDuJourId: string,
    @Param('nominationFileId', ParseBigIntPipe) fileId: bigint,
    @Body() { html, outdated }: EditOrdreDuJourFileBlockDto,
  ): Promise<void> {
    return this.ordresDuJour.editOrdreDuJourFileBlock({
      ordreDuJourId,
      authorId: authUser.id,
      fileId,
      html,
      outdated,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/ordres-du-jour/:ordreDuJourId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'nominationFileId', type: 'string', format: 'int64' })
  @LogAction('DOCUMENT_CONTENT_UPDATED', ORDRE_DU_JOUR_OF_ROUTE)
  resetOrdreDuJourFileBlock(
    @AuthedUser() authUser: { id: string },
    @Param('ordreDuJourId') ordreDuJourId: string,
    @Param('nominationFileId', ParseBigIntPipe) fileId: bigint,
  ): Promise<void> {
    return this.ordresDuJour.resetOrdreDuJourFileBlock({ ordreDuJourId, authorId: authUser.id, fileId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/ordres-du-jour/:ordreDuJourId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', ORDRE_DU_JOUR_OF_ROUTE)
  validateOrdreDuJour(
    @AuthedUser() authUser: { id: string },
    @Param('ordreDuJourId') ordreDuJourId: string,
  ): Promise<void> {
    return this.ordresDuJour.validateOrdreDuJour({ ordreDuJourId, authorId: authUser.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/ordres-du-jour/:ordreDuJourId/draft')
  @HttpCode(HttpStatus.NO_CONTENT)
  // going back to the validated content is the last change of the content
  @LogAction('DOCUMENT_CONTENT_UPDATED', ORDRE_DU_JOUR_OF_ROUTE)
  discardOrdreDuJourDraft(@Param('ordreDuJourId') ordreDuJourId: string): Promise<void> {
    return this.ordresDuJour.discardOrdreDuJourDraft({ ordreDuJourId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/ordres-du-jour/:ordreDuJourId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_DELETED', ORDRE_DU_JOUR_OF_ROUTE, { removesTarget: true })
  deleteOrdreDuJour(@Param('ordreDuJourId') ordreDuJourId: string): Promise<void> {
    return this.ordresDuJour.deleteOrdreDuJour({ ordreDuJourId });
  }
}
