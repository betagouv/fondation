import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { createdDocument, documentOfRoute, LogAction } from '../../action-log';
import { FILE_MIME_TYPES } from '../../framework/files';
import { AuthedUser, HasRole } from '../../simple-auth';
import {
  DOC_NOMINATION_FILE_OUTCOMES,
  DocNominationFileOutcomeEnum,
} from '../shared/domain/doc-nomination-file-outcome';
import { FoundOrdresDuJourDto } from '../shared/infrastructure/finders/ordre-du-jour.finder';

import {
  CreatedProcesVerbalDto,
  CreateProcesVerbalDto,
  DetailedProcesVerbalDocumentDto,
  EditProcesVerbalBlockDto,
  EditedProcesVerbalFileNoteDto,
  EditProcesVerbalFileNoteDto,
  EditProcesVerbalSectionIntroBlockDto,
  EditProcesVerbalSectionTitleDto,
  ListOrdresDuJourForNewProcesVerbalQueryDto,
  UpdateProcesVerbalDto,
} from './infrastructure/proces-verbaux.dto';
import { ProcesVerbauxFilter } from './infrastructure/proces-verbaux.filter';
import { DetailedProcesVerbalMetadataDto } from './infrastructure/queries/details-proces-verbal.query';
import { DetailedSessionProcesVerbalDto } from './infrastructure/queries/details-session-proces-verbal.query';
import { ProcesVerbauxService } from './proces-verbaux.service';

// one save of the document sends a request per block changed: the line of the day groups them
const PROCES_VERBAL_OF_ROUTE = documentOfRoute('PROCES_VERBAL', 'procesVerbalId');

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(ProcesVerbauxFilter)
export class ProcesVerbauxController {
  constructor(private readonly procesVerbaux: ProcesVerbauxService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/sessions/:sessionId/proces-verbaux/:procesVerbalId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedSessionProcesVerbalDto,
  })
  detailsSessionProcesVerbal(
    @Param('sessionId') sessionId: string,
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<DetailedSessionProcesVerbalDto> {
    return this.procesVerbaux.detailsSessionProcesVerbal({ procesVerbalId, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/sessions/:sessionId/proces-verbaux')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: CreatedProcesVerbalDto, status: HttpStatus.CREATED })
  @LogAction('DOCUMENT_CREATED', createdDocument('PROCES_VERBAL'))
  createProcesVerbal(
    @Param('sessionId') sessionId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: CreateProcesVerbalDto,
  ): Promise<CreatedProcesVerbalDto> {
    return this.procesVerbaux.createProcesVerbal({
      absentMembreIds: body.absentMembreIds,
      authorId: authUser.id,
      hasRenunciation: body.hasRenunciation,
      justiceDepartmentContactId: body.justiceDepartmentContactId,
      ordreDuJourId: body.ordreDuJourId,
      presidentDeSeanceId: body.presidentDeSeanceId,
      secretaireDeSeanceId: body.secretaireDeSeanceId,
      sessionId,
      sessionMeetingDate: body.sessionMeetingDate,
      sessionMeetingEndingTime: body.sessionMeetingEndingTime,
      sessionMeetingTime: body.sessionMeetingTime,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/sessions/:sessionId/new-proces-verbaux/ordres-du-jour')
  @ZodResponse({
    status: HttpStatus.OK,
    type: FoundOrdresDuJourDto,
  })
  listOrdresDuJourForNewProcesVerbal(
    @Param('sessionId') sessionId: string,
    @Query() query: ListOrdresDuJourForNewProcesVerbalQueryDto,
  ): Promise<FoundOrdresDuJourDto> {
    return this.procesVerbaux.listOrdresDuJourForNewProcesVerbal({
      sessionId,
      ignoreProcesVerbalId: query.ignoreProcesVerbalId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @ApiProduces('text/html')
  @ApiOkResponse({ content: { 'text/html': {} } })
  @Get('/proces-verbaux/:procesVerbalId.html')
  generateProcesVerbalHtml(@Param('procesVerbalId') procesVerbalId: string): Promise<string> {
    return this.procesVerbaux.getOrCreateProcesVerbalDocument({ id: procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @ApiProduces(FILE_MIME_TYPES.pdf)
  @ApiOkResponse({ content: { [FILE_MIME_TYPES.pdf]: {} } })
  @Get('/proces-verbaux/:procesVerbalId.pdf')
  generateProcesVerbalPdf(@Param('procesVerbalId') procesVerbalId: string): Promise<StreamableFile> {
    return this.procesVerbaux.getOrCreateProcesVerbalDocumentPdf({ id: procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/proces-verbaux/:procesVerbalId')
  @ZodResponse({
    type: DetailedProcesVerbalMetadataDto,
    status: HttpStatus.OK,
  })
  detailsProcesVerbal(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<DetailedProcesVerbalMetadataDto> {
    return this.procesVerbaux.detailsProcesVerbalMetadata({ procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/proces-verbaux/:procesVerbalId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_METADATA_UPDATED', PROCES_VERBAL_OF_ROUTE)
  async updateProcesVerbal(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Body() body: UpdateProcesVerbalDto,
  ): Promise<void> {
    await this.procesVerbaux.updateProcesVerbal({
      absentMembreIds: body.absentMembreIds,
      authorId: authUser.id,
      hasRenunciation: body.hasRenunciation,
      id: procesVerbalId,
      justiceDepartmentContactId: body.justiceDepartmentContactId,
      presidentDeSeanceId: body.presidentDeSeanceId,
      secretaireDeSeanceId: body.secretaireDeSeanceId,
      sessionMeetingDate: body.sessionMeetingDate,
      sessionMeetingEndingTime: body.sessionMeetingEndingTime,
      sessionMeetingTime: body.sessionMeetingTime,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/proces-verbaux/:procesVerbalId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', PROCES_VERBAL_OF_ROUTE)
  validateProcesVerbal(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<void> {
    return this.procesVerbaux.validateProcesVerbal({ id: procesVerbalId, authorId: authUser.id });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/draft')
  @HttpCode(HttpStatus.NO_CONTENT)
  // going back to the validated content is the last change of the content
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  discardProcesVerbalDraft(@Param('procesVerbalId') procesVerbalId: string): Promise<void> {
    return this.procesVerbaux.discardProcesVerbalDraft({ id: procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/proces-verbaux/:procesVerbalId/blocks')
  @ZodResponse({ type: DetailedProcesVerbalDocumentDto, status: HttpStatus.OK })
  detailsProcesVerbalDocument(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<DetailedProcesVerbalDocumentDto> {
    return this.procesVerbaux.detailsProcesVerbalDocument({ id: procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/proces-verbaux/:procesVerbalId/blocks/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  editProcesVerbalIntro(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Body() body: EditProcesVerbalBlockDto,
  ): Promise<void> {
    return this.procesVerbaux.editProcesVerbalIntro({
      authorId: authUser.id,
      id: procesVerbalId,
      html: body.html,
      outdated: body.outdated,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalIntro(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalIntro({ authorId: authUser.id, id: procesVerbalId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/proces-verbaux/:procesVerbalId/blocks/conclusion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  editProcesVerbalConclusion(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Body() body: EditProcesVerbalBlockDto,
  ): Promise<void> {
    return this.procesVerbaux.editProcesVerbalConclusion({
      authorId: authUser.id,
      id: procesVerbalId,
      html: body.html,
      outdated: body.outdated,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/conclusion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalConclusion(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalConclusion({
      authorId: authUser.id,
      id: procesVerbalId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/proces-verbaux/:procesVerbalId/blocks/:outcome/title')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  editProcesVerbalSectionTitle(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
    @Body() body: EditProcesVerbalSectionTitleDto,
  ): Promise<void> {
    return this.procesVerbaux.editProcesVerbalSectionTitle({
      authorId: authUser.id,
      id: procesVerbalId,
      outcome,
      text: body.text,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/:outcome/title')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalSectionTitle(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalSectionTitle({
      authorId: authUser.id,
      id: procesVerbalId,
      outcome,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/proces-verbaux/:procesVerbalId/blocks/:outcome/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  editProcesVerbalSectionIntro(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
    @Body() body: EditProcesVerbalSectionIntroBlockDto,
  ): Promise<void> {
    return this.procesVerbaux.editProcesVerbalSectionIntro({
      authorId: authUser.id,
      outcome,
      html: body.html,
      id: procesVerbalId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/:outcome/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalSectionIntro(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalSectionIntro({
      authorId: authUser.id,
      id: procesVerbalId,
      outcome,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalFile(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalFile({
      authorId: authUser.id,
      id: procesVerbalId,
      nominationFileId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/proces-verbaux/:procesVerbalId/blocks/files/:nominationFileId/note')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: EditedProcesVerbalFileNoteDto })
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  editProcesVerbalFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('nominationFileId') nominationFileId: string,
    @Body() body: EditProcesVerbalFileNoteDto,
  ): Promise<EditedProcesVerbalFileNoteDto> {
    return this.procesVerbaux.editProcesVerbalFileNote({
      authorId: authUser.id,
      html: body.html,
      id: procesVerbalId,
      nominationFileId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/files/:nominationFileId/note')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  deleteProcesVerbalFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.procesVerbaux.deleteProcesVerbalFileNote({
      authorId: authUser.id,
      id: procesVerbalId,
      nominationFileId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId/blocks/files/:nominationFileId/note/edition')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', PROCES_VERBAL_OF_ROUTE)
  resetProcesVerbalFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('procesVerbalId') procesVerbalId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.procesVerbaux.resetProcesVerbalFileNote({
      authorId: authUser.id,
      id: procesVerbalId,
      nominationFileId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/proces-verbaux/:procesVerbalId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_DELETED', PROCES_VERBAL_OF_ROUTE, { removesTarget: true })
  async deleteProcesVerbal(@Param('procesVerbalId') procesVerbalId: string): Promise<void> {
    await this.procesVerbaux.deleteProcesVerbal({ id: procesVerbalId });
  }
}
