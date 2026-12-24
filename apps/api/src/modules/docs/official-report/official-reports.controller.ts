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
  CreatedOfficialReportDto,
  CreateOfficialReportDto,
  DetailedOfficialReportDocumentDto,
  EditOfficialReportBlockDto,
  EditedOfficialReportFileNoteDto,
  EditOfficialReportFileNoteDto,
  EditOfficialReportSectionIntroBlockDto,
  EditOfficialReportSectionTitleDto,
  ListOrdresDuJourForNewOfficialReportQueryDto,
  UpdateOfficialReportDto,
} from './infrastructure/official-reports.dto';
import { OfficialReportsFilter } from './infrastructure/official-reports.filter';
import { DetailedOfficialReportMetadataDto } from './infrastructure/queries/details-official-report.query';
import { DetailedSessionOfficialReportDto } from './infrastructure/queries/details-session-official-report.query';
import { OfficialReportsService } from './official-reports.service';

// one save of the document sends a request per block changed: the line of the day groups them
const OFFICIAL_REPORT_OF_ROUTE = documentOfRoute('OFFICIAL_REPORT', 'officialReportId');

@ApiTags('Docs')
@Controller('/api/docs/v1')
@UseInterceptors(OfficialReportsFilter)
export class OfficialReportsController {
  constructor(private readonly officialReports: OfficialReportsService) {}

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/sessions/:sessionId/official-reports/:officialReportId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedSessionOfficialReportDto,
  })
  detailsSessionOfficialReport(
    @Param('sessionId') sessionId: string,
    @Param('officialReportId') officialReportId: string,
  ): Promise<DetailedSessionOfficialReportDto> {
    return this.officialReports.detailsSessionOfficialReport({ officialReportId, sessionId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/sessions/:sessionId/official-reports')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: CreatedOfficialReportDto, status: HttpStatus.CREATED })
  @LogAction('DOCUMENT_CREATED', createdDocument('OFFICIAL_REPORT'))
  createOfficialReport(
    @Param('sessionId') sessionId: string,
    @AuthedUser() authUser: { id: string },
    @Body() body: CreateOfficialReportDto,
  ): Promise<CreatedOfficialReportDto> {
    return this.officialReports.createOfficialReport({
      sessionId,
      authorId: authUser.id,
      sessionMeetingDate: body.sessionMeetingDate,
      sessionMeetingTime: body.sessionMeetingTime,
      sessionMeetingEndingTime: body.sessionMeetingEndingTime,
      hasRenunciation: body.hasRenunciation,
      justiceDepartmentContactId: body.justiceDepartmentContactId,
      chairmanId: body.chairmanId,
      secretaryId: body.secretaryId,
      ordreDuJourId: body.ordreDuJourId,
      absentMemberIds: body.absentMemberIds,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/sessions/:sessionId/new-official-reports/ordres-du-jour')
  @ZodResponse({
    status: HttpStatus.OK,
    type: FoundOrdresDuJourDto,
  })
  listOrdresDuJourForNewOfficialReport(
    @Param('sessionId') sessionId: string,
    @Query() query: ListOrdresDuJourForNewOfficialReportQueryDto,
  ): Promise<FoundOrdresDuJourDto> {
    return this.officialReports.listOrdresDuJourForNewOfficialReport({
      sessionId,
      ignoreOfficialReportId: query.ignoreOfficialReportId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiProduces('text/html')
  @ApiOkResponse({ content: { 'text/html': {} } })
  @Get('/official-reports/:officialReportId.html')
  generateOfficialReportHtml(@Param('officialReportId') officialReportId: string): Promise<string> {
    return this.officialReports.getOrCreateOfficialReportDocument({ id: officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @ApiProduces(FILE_MIME_TYPES.pdf)
  @ApiOkResponse({ content: { [FILE_MIME_TYPES.pdf]: {} } })
  @Get('/official-reports/:officialReportId.pdf')
  generateOfficialReportPdf(@Param('officialReportId') officialReportId: string): Promise<StreamableFile> {
    return this.officialReports.getOrCreateOfficialReportDocumentPdf({ id: officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/official-reports/:officialReportId')
  @ZodResponse({
    type: DetailedOfficialReportMetadataDto,
    status: HttpStatus.OK,
  })
  detailsOfficialReport(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
  ): Promise<DetailedOfficialReportMetadataDto> {
    return this.officialReports.detailsOfficialReportMetadata({ officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Put('/official-reports/:officialReportId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_METADATA_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  async updateOfficialReport(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Body() body: UpdateOfficialReportDto,
  ): Promise<void> {
    await this.officialReports.updateOfficialReport({
      id: officialReportId,
      authorId: authUser.id,
      sessionMeetingDate: body.sessionMeetingDate,
      sessionMeetingTime: body.sessionMeetingTime,
      sessionMeetingEndingTime: body.sessionMeetingEndingTime,
      hasRenunciation: body.hasRenunciation,
      justiceDepartmentContactId: body.justiceDepartmentContactId,
      chairmanId: body.chairmanId,
      secretaryId: body.secretaryId,
      absentMemberIds: body.absentMemberIds,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Post('/official-reports/:officialReportId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_VALIDATED', OFFICIAL_REPORT_OF_ROUTE)
  validateOfficialReport(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
  ): Promise<void> {
    return this.officialReports.validateOfficialReport({ id: officialReportId, authorId: authUser.id });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/draft')
  @HttpCode(HttpStatus.NO_CONTENT)
  // going back to the validated content is the last change of the content
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  discardOfficialReportDraft(@Param('officialReportId') officialReportId: string): Promise<void> {
    return this.officialReports.discardOfficialReportDraft({ id: officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Get('/official-reports/:officialReportId/blocks')
  @ZodResponse({ type: DetailedOfficialReportDocumentDto, status: HttpStatus.OK })
  detailsOfficialReportDocument(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
  ): Promise<DetailedOfficialReportDocumentDto> {
    return this.officialReports.detailsOfficialReportDocument({ id: officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/official-reports/:officialReportId/blocks/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  editOfficialReportIntro(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Body() body: EditOfficialReportBlockDto,
  ): Promise<void> {
    return this.officialReports.editOfficialReportIntro({
      authorId: authUser.id,
      id: officialReportId,
      html: body.html,
      outdated: body.outdated,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportIntro(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportIntro({ authorId: authUser.id, id: officialReportId });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/official-reports/:officialReportId/blocks/conclusion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  editOfficialReportConclusion(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Body() body: EditOfficialReportBlockDto,
  ): Promise<void> {
    return this.officialReports.editOfficialReportConclusion({
      authorId: authUser.id,
      id: officialReportId,
      html: body.html,
      outdated: body.outdated,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/conclusion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportConclusion(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportConclusion({
      authorId: authUser.id,
      id: officialReportId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/official-reports/:officialReportId/blocks/:outcome/title')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  editOfficialReportSectionTitle(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
    @Body() body: EditOfficialReportSectionTitleDto,
  ): Promise<void> {
    return this.officialReports.editOfficialReportSectionTitle({
      authorId: authUser.id,
      id: officialReportId,
      outcome,
      text: body.text,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/:outcome/title')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportSectionTitle(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportSectionTitle({
      authorId: authUser.id,
      id: officialReportId,
      outcome,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/official-reports/:officialReportId/blocks/:outcome/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  editOfficialReportSectionIntro(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
    @Body() body: EditOfficialReportSectionIntroBlockDto,
  ): Promise<void> {
    return this.officialReports.editOfficialReportSectionIntro({
      authorId: authUser.id,
      outcome,
      html: body.html,
      id: officialReportId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/:outcome/intro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'outcome', enum: DOC_NOMINATION_FILE_OUTCOMES })
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportSectionIntro(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('outcome', new ParseEnumPipe(DOC_NOMINATION_FILE_OUTCOMES))
    outcome: DocNominationFileOutcomeEnum,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportSectionIntro({
      authorId: authUser.id,
      id: officialReportId,
      outcome,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/files/:nominationFileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportFile(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportFile({
      authorId: authUser.id,
      id: officialReportId,
      nominationFileId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Patch('/official-reports/:officialReportId/blocks/files/:nominationFileId/note')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: EditedOfficialReportFileNoteDto })
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  editOfficialReportFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('nominationFileId') nominationFileId: string,
    @Body() body: EditOfficialReportFileNoteDto,
  ): Promise<EditedOfficialReportFileNoteDto> {
    return this.officialReports.editOfficialReportFileNote({
      authorId: authUser.id,
      html: body.html,
      id: officialReportId,
      nominationFileId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/files/:nominationFileId/note')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  deleteOfficialReportFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.officialReports.deleteOfficialReportFileNote({
      authorId: authUser.id,
      id: officialReportId,
      nominationFileId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId/blocks/files/:nominationFileId/note/edition')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_CONTENT_UPDATED', OFFICIAL_REPORT_OF_ROUTE)
  resetOfficialReportFileNote(
    @AuthedUser() authUser: { id: string },
    @Param('officialReportId') officialReportId: string,
    @Param('nominationFileId') nominationFileId: string,
  ): Promise<void> {
    return this.officialReports.resetOfficialReportFileNote({
      authorId: authUser.id,
      id: officialReportId,
      nominationFileId,
    });
  }

  @HasRole('ADJOINT_SECRETAIRE_GENERAL')
  @Delete('/official-reports/:officialReportId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('DOCUMENT_DELETED', OFFICIAL_REPORT_OF_ROUTE, { removesTarget: true })
  async deleteOfficialReport(@Param('officialReportId') officialReportId: string): Promise<void> {
    await this.officialReports.deleteOfficialReport({ id: officialReportId });
  }
}
