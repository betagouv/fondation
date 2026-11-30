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

import { AgendasService } from './agendas.service';
import {
  CreatedAgendaDto,
  CreateOrUpdateAgendaDto,
  EditAgendaFileBlockDto,
  UpdateAgendaFilesDto,
  UpdateAgendaMetadataDto,
} from './infrastructure/agendas.dto';
import { AgendasFilter } from './infrastructure/agendas.filter';
import { DetailedAgendaDocumentBlocksDto } from './infrastructure/queries/details-agenda-document-blocks.query';
import { DetailedAgendaFilesDto } from './infrastructure/queries/details-agenda-files.query';
import { DetailedAgendaMetadata } from './infrastructure/queries/details-agenda-metadata.query';
import { DetailedSessionAgenda } from './infrastructure/queries/details-session-agenda.query';

const AGENDA_OF_ROUTE = documentOfRoute('AGENDA', 'agendaId');

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(AgendasFilter)
export class AgendasController {
  constructor(private readonly agendas: AgendasService) {}

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/sessions/:sessionId/agendas')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: CreatedAgendaDto, status: HttpStatus.CREATED })
  @LogAction('DOCUMENT_CREATED', createdDocument('AGENDA'))
  createAgenda(
    @AuthedUser() authUser: { id: string },
    @Param('sessionId') sessionId: string,
    @Body() body: CreateOrUpdateAgendaDto,
  ): Promise<CreatedAgendaDto> {
    return this.agendas.createAgenda({
      sessionId,
      date: body.date,
      authorId: authUser.id,
      chairmanId: body.chairmanId,
      nominationFileIds: body.nominationFileIds,
      sessionMeetingDate: body.sessionMeetingDate,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/agendas/:agendaId/metadata')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_METADATA_UPDATED', AGENDA_OF_ROUTE)
  updateAgendaMetadata(
    @Param('agendaId') agendaId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: UpdateAgendaMetadataDto,
  ): Promise<void> {
    return this.agendas.updateAgendaMetadata({
      agendaId,
      date: body.date,
      authorId: authUser.id,
      chairmanId: body.chairmanId,
      sessionMeetingDate: body.sessionMeetingDate,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/agendas/:agendaId/files')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('AGENDA_FILES_UPDATED', AGENDA_OF_ROUTE)
  updateAgendaFiles(
    @Param('agendaId') agendaId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: UpdateAgendaFilesDto,
  ): Promise<void> {
    return this.agendas.updateAgendaFiles({
      agendaId,
      authorId: authUser.id,
      nominationFileIds: body.nominationFileIds,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/sessions/:sessionId/agendas/:agendaId')
  @ZodResponse({ type: DetailedSessionAgenda, status: HttpStatus.OK })
  detailsSessionAgenda(
    @Param('sessionId') sessionId: string,
    @Param('agendaId') agendaId: string,
  ): Promise<DetailedSessionAgenda> {
    return this.agendas.detailsSessionAgenda({ sessionId, agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/agendas/:agendaId.html')
  @ApiProduces('text/html')
  @ApiOkResponse({ content: { 'text/html': {} } })
  @Header('content-type', 'text/html')
  generateAgendaHtml(@Param('agendaId') agendaId: string): Promise<string> {
    return this.agendas.getOrCreateAgendaDocument({ id: agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/agendas/:agendaId.pdf')
  @ApiOkResponse({ content: { [FILE_MIME_TYPES.pdf]: {} } })
  generateAgendaPdf(@Param('agendaId') agendaId: string): Promise<StreamableFile> {
    return this.agendas.getOrCreateAgendaDocumentPdf({ id: agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/agendas/:agendaId')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAgendaMetadata })
  detailsAgendaMetadata(@Param('agendaId') agendaId: string): Promise<DetailedAgendaMetadata> {
    return this.agendas.detailsAgendaMetadata({ agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/agendas/:agendaId/files')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAgendaFilesDto })
  detailsAgendaFiles(@Param('agendaId') agendaId: string): Promise<DetailedAgendaFilesDto> {
    return this.agendas.detailsAgendaFiles({ agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/agendas/:agendaId/blocks')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAgendaDocumentBlocksDto })
  detailsAgendaDocumentBlocks(@Param('agendaId') agendaId: string): Promise<DetailedAgendaDocumentBlocksDto> {
    return this.agendas.detailsAgendaDocumentBlocks({ agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/agendas/:agendaId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'nominationFileId', type: 'string', format: 'int64' })
  @LogAction('DOCUMENT_CONTENT_UPDATED', AGENDA_OF_ROUTE)
  editAgendaFileBlock(
    @AuthedUser() authUser: { id: string },
    @Param('agendaId') agendaId: string,
    @Param('nominationFileId', ParseBigIntPipe) fileId: bigint,
    @Body() { html, outdated }: EditAgendaFileBlockDto,
  ): Promise<void> {
    return this.agendas.editAgendaFileBlock({ agendaId, authorId: authUser.id, fileId, html, outdated });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/agendas/:agendaId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'nominationFileId', type: 'string', format: 'int64' })
  @LogAction('DOCUMENT_CONTENT_UPDATED', AGENDA_OF_ROUTE)
  resetAgendaFileBlock(
    @AuthedUser() authUser: { id: string },
    @Param('agendaId') agendaId: string,
    @Param('nominationFileId', ParseBigIntPipe) fileId: bigint,
  ): Promise<void> {
    return this.agendas.resetAgendaFileBlock({ agendaId, authorId: authUser.id, fileId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/agendas/:agendaId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', AGENDA_OF_ROUTE)
  validateAgenda(@AuthedUser() authUser: { id: string }, @Param('agendaId') agendaId: string): Promise<void> {
    return this.agendas.validateAgenda({ agendaId, authorId: authUser.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/agendas/:agendaId/draft')
  @HttpCode(HttpStatus.NO_CONTENT)
  // going back to the validated content is the last change of the content
  @LogAction('DOCUMENT_CONTENT_UPDATED', AGENDA_OF_ROUTE)
  discardAgendaDraft(@Param('agendaId') agendaId: string): Promise<void> {
    return this.agendas.discardAgendaDraft({ agendaId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/agendas/:agendaId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_DELETED', AGENDA_OF_ROUTE, { removesTarget: true })
  deleteAgenda(@Param('agendaId') agendaId: string): Promise<void> {
    return this.agendas.deleteAgenda({ agendaId });
  }
}
