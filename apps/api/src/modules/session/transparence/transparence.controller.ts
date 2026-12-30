import {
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
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { DateOnly } from '../../../utils/date-only';
import { LogAction, pathParam, targetOfPropositions, when } from '../../action-log';
import {
  FILE_EXTENSIONS,
  FILE_MIME_TYPES,
  Multipart,
  RenameAttachmentDto,
  UseMultipartBody,
} from '../../framework/files';
import { ApiPaginated, Pagination, QueryPagination } from '../../framework/pagination';
import type { Impersonation } from '../../shared/policies/personal-content.policies';
import type { RoleEnum } from '../../shared/role.enum';
import { AuthedUser, AuthedUserId, HasRole } from '../../simple-auth';

import { LodamTransparenceProposition } from './domain/transparence-proposition';
import { AutoAffectationDto } from './infrastructure/dtos/auto-affectation.dto';
import {
  AffectRapporteursDto,
  ListPropositionsQueryDto,
  UpdatedMembresDeportesDto,
  UpdateMembresDeportesDto,
  UpdatePropositionsMembresDeportesDto,
  UpdateAuditionDateDto,
  UpdateAuditionRequestDto,
  UpdateCommentDto,
  UpdateMissingEvaluationCommentDto,
  UpdateMissingEvaluationDto,
  UpdatePropositionsPrioritiesDto,
} from './infrastructure/dtos/proposition.dto';
import {
  CountedSessionAuditionsDto,
  ListedSessionAuditionsDto,
  ListSessionAuditionsQueryDto,
} from './infrastructure/dtos/session-audition.dto';
import {
  CountUnaffectedPropositionsQueryDto,
  CreatedNominationSessionDto,
  DefineIssuePropositionDto,
  DefineIssuePropositionsDto,
  ImportNominationSessionFromLodamXlsxDto,
  ListGdsNominationSessionsQueryDto,
  UpdateNominationSessionDto,
  UpdateNominationSessionPropositionsObservantsAnnoncesDto,
  UploadPropositionAttachmentsDto,
  UploadSessionAttachmentsDto,
  WriteSessionCommentDto,
} from './infrastructure/dtos/transparence-session.dto';
import { LodamXlsxPipe } from './infrastructure/lodam-xlsx.pipe';
import { PropositionsStatusCountDto } from './infrastructure/queries/count-propositions-by-status.query';
import { CountedUnaffectedPropositionsDto } from './infrastructure/queries/count-unaffected-propositions.query';
import { CountUsersNewSessionsDto } from './infrastructure/queries/count-users-new-sessions.query';
import { DetailedAffectationHistoryDto } from './infrastructure/queries/detail-affectation-history.query';
import { DetailedAuditionsPublicationDto } from './infrastructure/queries/detail-auditions-publication.query';
import { DetailedNominationSessionAttachmentDto } from './infrastructure/queries/detail-nomination-session-attachment.query';
import { DetailedNominationSessionDto } from './infrastructure/queries/detail-nomination-session.query';
import { DetailedPropositionAttachmentDto } from './infrastructure/queries/detail-proposition-attachment.query';
import { DetailedPropositionAuditionHistoryDto } from './infrastructure/queries/detail-proposition-audition-history.query';
import { DetailedSessionCommentDto } from './infrastructure/queries/detail-session-comment.query';
import { LolfiMagistratUrlDto } from './infrastructure/queries/get-lolfi-magistrat-url.query';
import { ListedCurrentlyAffectedRapporteursDto } from './infrastructure/queries/list-currently-affected-rapporteurs.query';
import { ListedNominationSessionAttachmentDto } from './infrastructure/queries/list-nomination-session-attachments.query';
import { ListedNominationSessionsDto } from './infrastructure/queries/list-nomination-sessions.query';
import { ListedPropositionAttachmentDto } from './infrastructure/queries/list-proposition-attachments.query';
import {
  DetailedPropositionDto,
  PaginatedPropositions,
} from './infrastructure/queries/list-propositions.query';
import { TransparenceExceptionFilter } from './infrastructure/transparence.filter';
import { TransparenceService } from './infrastructure/transparence.service';

@ApiTags('Sessions')
@UseInterceptors(TransparenceExceptionFilter)
@Controller('/api/sessions/v2')
export class SessionController {
  constructor(private readonly sessions: TransparenceService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/garde-des-sceaux')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedNominationSessionsDto })
  listSessionsOfTypeGardeDesSceaux(
    @QueryPagination() pagination: Pagination,
    @Query() query: ListGdsNominationSessionsQueryDto,
  ): Promise<ListedNominationSessionsDto> {
    return this.sessions.listNominationSessions({
      formations: query.formations,
      pagination,
      search: query.search || null,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      typeDeSaisine: 'TRANSPARENCE_GDS',
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/new/count')
  @ZodResponse({ status: HttpStatus.OK, type: CountUsersNewSessionsDto })
  countUsersNewSessions(): Promise<CountUsersNewSessionsDto> {
    return this.sessions.countUsersNewSessions();
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/validation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('SESSION_VALIDATED')
  async validateSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @AuthedUserId() userId: string,
  ): Promise<void> {
    await this.sessions.validateSession({ sessionId, userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('SESSION_ARCHIVED')
  archiveSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @AuthedUserId() userId: string,
  ): Promise<void> {
    return this.sessions.archiveSession({ sessionId, userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/comment')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedSessionCommentDto })
  detailSessionComment(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<DetailedSessionCommentDto> {
    return this.sessions.detailComment({ sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/comment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('SESSION_COMMENT_UPDATED')
  writeSessionComment(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() body: WriteSessionCommentDto,
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
  ): Promise<void> {
    return this.sessions.writeComment({
      comment: body.comment,
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('ADMIN')
  @Post('/lodam')
  @UseMultipartBody({ schema: ImportNominationSessionFromLodamXlsxDto })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CreatedNominationSessionDto,
  })
  async createSessionFromLodam(
    @AuthedUser() user: { id: string },
    @Body(LodamXlsxPipe)
    propositions: LodamTransparenceProposition[],
    @Body()
    { form }: ImportNominationSessionFromLodamXlsxDto,
  ): Promise<CreatedNominationSessionDto> {
    return this.sessions.createNominationSessionFromLodam({
      ...form,
      dueDate: form.dueDate ?? null,
      posteStartDate: form.posteStartDate ?? null,
      propositions,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/lodam/:sessionId/observants-annonces')
  @UseMultipartBody({ schema: UpdateNominationSessionPropositionsObservantsAnnoncesDto })
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateSessionObservantsAnnonces(
    @Param('sessionId') sessionId: string,
    @Body(LodamXlsxPipe)
    propositions: LodamTransparenceProposition[],
  ) {
    await this.sessions.updateSessionPropositionObservantsAnnonces({
      propositions,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/propositions/rapporteurs')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('RAPPORTEURS_AFFECTED', (request) => [
    targetOfPropositions({
      propositionIds: (request.body as AffectRapporteursDto).items.map(({ propositionId }) => propositionId),
      sessionId: pathParam(request, 'sessionId'),
    }),
  ])
  async affectRapporteurs(
    @AuthedUserId() userId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: AffectRapporteursDto,
  ): Promise<void> {
    await this.sessions.affectRapporteurs({
      affectations: body.items,
      authorId: userId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/priorities')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async updatePropositionsPriorities(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() body: UpdatePropositionsPrioritiesDto,
  ): Promise<void> {
    await this.sessions.updatePropositionsPriorities({ items: body.items, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  @Get('/:sessionId/propositions.xlsx')
  listPropositionsAsExcel(@Param('sessionId', ParseUUIDPipe) sessionId: string): Promise<StreamableFile> {
    return this.sessions.listPropositionsAsExcel({ sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  @Get('/:sessionId/auditions.xlsx')
  listSessionAuditionsAsExcel(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<StreamableFile> {
    return this.sessions.listSessionAuditionsAsExcel({ role: user.role, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/auditions/publications')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('AUDITIONS_PUBLISHED')
  async publishSessionAuditions(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.sessions.publishAuditions({
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/auditions/publications/last')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAuditionsPublicationDto })
  detailLastSessionAuditionsPublication(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<DetailedAuditionsPublicationDto> {
    return this.sessions.detailAuditionsPublication({ sessionId });
  }

  @HasRole()
  @Get('/:sessionId/auditions/counts')
  @ZodResponse({ status: HttpStatus.OK, type: CountedSessionAuditionsDto })
  countSessionAuditions(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<CountedSessionAuditionsDto> {
    return this.sessions.countSessionAuditions({ role: user.role, sessionId });
  }

  @HasRole()
  @Get('/:sessionId/auditions')
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedSessionAuditionsDto })
  listSessionAuditions(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @QueryPagination() pagination: Pagination,
    @Query(ZodValidationPipe) query: ListSessionAuditionsQueryDto,
  ): Promise<ListedSessionAuditionsDto> {
    return this.sessions.listSessionAuditions({
      filters: { rapporteurIds: query.rapporteurIds ?? [], search: query.search ?? null },
      pagination,
      role: user.role,
      sessionId,
      sortBy: query.sortBy ?? null,
      sortDesc: query.sortDesc,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Header('Content-Type', FILE_MIME_TYPES.xlsx)
  @Get('/:sessionId/propositions/missing-evaluations.xlsx')
  listMissingEvaluationsAsExcel(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<StreamableFile> {
    return this.sessions.listMissingEvaluationsAsExcel({ sessionId });
  }

  @HasRole()
  @Get('/:sessionId/propositions')
  @ApiPaginated()
  @ZodResponse({
    status: HttpStatus.OK,
    type: PaginatedPropositions,
  })
  listPropositions(
    @Param('sessionId') sessionId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @QueryPagination() pagination: Pagination,
    @Query(ZodValidationPipe) query: ListPropositionsQueryDto,
  ) {
    return this.sessions.listPropositions({
      filters: {
        issues: query.issues,
        missingEvaluation: query.missingEvaluation,
        priorities: query.priorities ?? [],
        propositionIds: query.propositionIds,
        rapporteurIds: query.rapporteurIds ?? [],
        search: query.search || null,
      },
      pagination,
      sessionId,
      sorting: { sortBy: query.sortBy, sortDesc: query.sortDesc },
      user,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/propositions/rapporteurs/versions/history')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedAffectationHistoryDto })
  detailAffectationHistory(@Param('sessionId') sessionId: string): Promise<DetailedAffectationHistoryDto> {
    return this.sessions.detailAffectationHistory({ sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/propositions/rapporteurs/versions/last/unaffected-count')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: CountedUnaffectedPropositionsDto })
  countUnaffectedPropositions(
    @Param('sessionId') sessionId: string,
    @Query() { propositionIds }: CountUnaffectedPropositionsQueryDto,
  ): Promise<CountedUnaffectedPropositionsDto> {
    return this.sessions.countUnaffectedPropositions({
      propositionIds,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/propositions/status-counts')
  @ZodResponse({ status: HttpStatus.OK, type: PropositionsStatusCountDto })
  countPropositionsByStatus(@Param('sessionId') sessionId: string): Promise<PropositionsStatusCountDto> {
    return this.sessions.countPropositionsByStatus({ sessionId });
  }

  @HasRole()
  @Get('/:sessionId/propositions/rapporteurs/versions/last/membres')
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedCurrentlyAffectedRapporteursDto,
  })
  listCurrentlyAffectedRapporteurs(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId') sessionId: string,
  ): Promise<ListedCurrentlyAffectedRapporteursDto> {
    return this.sessions.listCurrentlyAffectedRapporteurs({ role: user.role, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/propositions/rapporteurs/versions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('AFFECTATIONS_PUBLISHED')
  publishNominationSessionAffectationsVersion(
    @Param('sessionId') sessionId: string,
    @AuthedUserId() userId: string,
  ): Promise<void> {
    return this.sessions.publishNominationSessionAffectationsVersion({
      sessionId,
      userId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Post('/:sessionId/auto-affectation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('RAPPORTEURS_AUTO_AFFECTED')
  async autoAffectation(
    @AuthedUserId() userId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: AutoAffectationDto,
  ): Promise<void> {
    await this.sessions.autoAffectation({
      authorId: userId,
      excludedMembreIds: body.excludedMembreIds,
      propositionIds: body.propositionIds,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/:sessionId/propositions/:propositionId/comment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('PROPOSITION_COMMENT_DEFINED')
  async updatePropositionComment(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() body: UpdateCommentDto,
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
  ): Promise<void> {
    await this.sessions.updatePropositionComment({
      comment: body.comment,
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/missing-evaluation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async updatePropositionMissingEvaluation(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() body: UpdateMissingEvaluationDto,
  ): Promise<void> {
    await this.sessions.updatePropositionMissingEvaluation({
      missingEvaluation: body.missingEvaluation,
      propositionId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/:sessionId/propositions/:propositionId/missing-evaluation/comment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async updatePropositionMissingEvaluationComment(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() body: UpdateMissingEvaluationCommentDto,
  ): Promise<void> {
    await this.sessions.updatePropositionMissingEvaluationComment({
      comment: body.comment,
      propositionId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/membres-deportes')
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ status: HttpStatus.OK, type: UpdatedMembresDeportesDto })
  updateMembresDeportes(
    @AuthedUserId() authorId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Body() body: UpdateMembresDeportesDto,
  ): Promise<UpdatedMembresDeportesDto> {
    return this.sessions.updateMembresDeportes({
      authorId,
      membreIds: body.membreIds,
      propositionId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/membres-deportes')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async updatePropositionsMembresDeportes(
    @AuthedUserId() authorId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() body: UpdatePropositionsMembresDeportesDto,
  ): Promise<void> {
    await this.sessions.updatePropositionsMembresDeportes({ authorId, deports: body.items, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:sessionId/propositions/:propositionId/audition/history')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedPropositionAuditionHistoryDto })
  detailPropositionAuditionHistory(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
  ): Promise<DetailedPropositionAuditionHistoryDto> {
    return this.sessions.detailPropositionAuditionHistory({ propositionId, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/audition/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  // withdrawing an audition is not one of the actions logged
  @LogAction('AUDITION_ADDED', when((body) => (body as UpdateAuditionRequestDto).requested))
  async updatePropositionAuditionRequest(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Body() body: UpdateAuditionRequestDto,
  ): Promise<void> {
    await this.sessions.updatePropositionAuditionRequest({
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      propositionId,
      requested: body.requested,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/audition/schedule')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('AUDITION_DATE_DEFINED')
  async updatePropositionAuditionDate(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string } },
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() body: UpdateAuditionDateDto,
  ): Promise<void> {
    const auditionDateTime =
      !body.auditionDate || !body.auditionTime
        ? null
        : { date: DateOnly.fromJson(body.auditionDate), time: body.auditionTime };

    await this.sessions.updatePropositionAuditionDate({
      auditionDateTime,
      impersonatorId: user.impersonation?.impersonatorId ?? null,
      propositionId,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/issue')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  // an issue defined in bulk is told once, on the session
  @LogAction('ISSUE_PROPOSITION_DEFINED')
  async defineIssuePropositions(
    @Param('sessionId') sessionId: string,
    @Body() body: DefineIssuePropositionsDto,
  ): Promise<void> {
    await this.sessions.defineIssuePropositions({
      issue: body.issue,
      items: body.items,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/issue')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  @LogAction('ISSUE_PROPOSITION_DEFINED')
  async defineIssueProposition(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() body: DefineIssuePropositionDto,
  ): Promise<void> {
    await this.sessions.defineIssueProposition({
      comment: body.comment,
      issue: body.issue,
      propositionId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/:sessionId/propositions/:propositionId/alert')
  @HttpCode(HttpStatus.NO_CONTENT)
  async hidePropositionAlert(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
  ): Promise<void> {
    await this.sessions.hideAlert({ propositionId, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/multiattachments')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) =>
      `sessions/${request.params.sessionId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: UploadSessionAttachmentsDto,
  })
  async uploadSessionAttachments(
    @Param('sessionId') sessionId: string,
    @Body() { files }: Multipart<typeof UploadSessionAttachmentsDto>,
  ) {
    await this.sessions.addNominationSessionAttachments({
      files,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/:sessionId/attachments/:fileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeSessionAttachment(@Param('sessionId') sessionId: string, @Param('fileId') fileId: string) {
    await this.sessions.removeNominationSessionAttachment({
      fileId,
      sessionId,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/:sessionId/attachments/:fileId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async renameSessionAttachment(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.sessions.renameNominationSessionAttachment({ fileId, name, sessionId });
  }

  @HasRole()
  @Get('/:sessionId/attachments')
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedNominationSessionAttachmentDto,
  })
  async listNominationSessionAttachments(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId') sessionId: string,
  ): Promise<ListedNominationSessionAttachmentDto> {
    return this.sessions.listAttachments({ role: user.role, sessionId });
  }

  /** @warning this is a mutation */
  @HasRole()
  @Get('/:sessionId/attachments/:fileId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedNominationSessionAttachmentDto,
  })
  async createNominationSessionAttachmentUrl(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId') sessionId: string,
    @Param('fileId') fileId: string,
  ): Promise<DetailedNominationSessionAttachmentDto> {
    return this.sessions.detailAttachment({ fileId, role: user.role, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId/propositions/:propositionId/attachments')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseMultipartBody({
    destination: ({ id, mimetype, request }) =>
      `sessions/${request.params.sessionId}/files/${request.params.propositionId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: UploadPropositionAttachmentsDto,
  })
  async uploadPropositionAttachments(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Body() { files, form }: Multipart<typeof UploadPropositionAttachmentsDto>,
  ) {
    await this.sessions.addPropositionAttachments({
      files,
      propositionId,
      sessionId,
      type: form.type,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Delete('/:sessionId/propositions/:propositionId/attachments/:fileId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePropositionAttachment(
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Param('fileId') fileId: string,
  ) {
    await this.sessions.removePropositionAttachment({ fileId, propositionId, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Patch('/:sessionId/propositions/:propositionId/attachments/:fileId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  async renamePropositionAttachment(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.sessions.renamePropositionAttachment({ fileId, name, propositionId, sessionId });
  }

  @HasRole()
  @Get('/:sessionId/propositions/:propositionId/attachments')
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedPropositionAttachmentDto,
  })
  async listPropositionAttachments(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
  ): Promise<ListedPropositionAttachmentDto> {
    return this.sessions.listPropositionAttachments({ propositionId, role: user.role, sessionId });
  }

  /** @warning this is a mutation */
  @HasRole()
  @Get('/:sessionId/propositions/:propositionId/attachments/:fileId')
  @ZodResponse({
    status: HttpStatus.OK,
    type: DetailedPropositionAttachmentDto,
  })
  async createPropositionAttachmentUrl(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId') sessionId: string,
    @Param('propositionId') propositionId: string,
    @Param('fileId') fileId: string,
  ): Promise<DetailedPropositionAttachmentDto> {
    return this.sessions.detailPropositionAttachment({
      fileId,
      propositionId,
      role: user.role,
      sessionId,
    });
  }

  @HasRole()
  @Get('/:sessionId/propositions/:propositionId')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedPropositionDto })
  detailProposition(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
  ): Promise<DetailedPropositionDto> {
    return this.sessions.detailProposition({ propositionId, sessionId, user });
  }

  @HasRole()
  @Get('/:sessionId')
  @ZodResponse({ status: HttpStatus.OK, type: DetailedNominationSessionDto })
  async detailsNominationSession(
    @Param('sessionId') sessionId: string,
    @AuthedUser() user: { role: RoleEnum },
  ): Promise<DetailedNominationSessionDto> {
    return this.sessions.details({ role: user.role, sessionId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:sessionId')
  @UsePipes(ZodValidationPipe)
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('SESSION_UPDATED')
  async updateNominationSession(
    @Param('sessionId') sessionId: string,
    @Body() data: UpdateNominationSessionDto,
  ): Promise<void> {
    return this.sessions.update({
      data: {
        ...data,

        date: DateOnly.fromString(data.date, 'yyyy-MM-dd'),
        dsjPresentationDate: data.dsjPresentationDate
          ? DateOnly.fromString(data.dsjPresentationDate, 'yyyy-MM-dd')
          : null,
        dueDate: data.dueDate ? DateOnly.fromString(data.dueDate, 'yyyy-MM-dd') : null,
        observationsClosingDate: DateOnly.fromString(data.observationsClosingDate, 'yyyy-MM-dd'),
        posteStartDate: data.posteStartDate ? DateOnly.fromString(data.posteStartDate, 'yyyy-MM-dd') : null,
      },
      sessionId,
    });
  }

  @Get('/:sessionId/propositions/:propositionId/lolfi-url')
  @HasRole()
  @ZodResponse({ status: HttpStatus.OK, type: LolfiMagistratUrlDto })
  async getLolfiMagistratUrl(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('propositionId', ParseUUIDPipe) propositionId: string,
  ): Promise<LolfiMagistratUrlDto> {
    return this.sessions.getLolfiMagistratUrl({ propositionId, role: user.role, sessionId });
  }

  @Delete('/:sessionId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LogAction('SESSION_DELETED')
  deleteNominationSession(
    @Param('sessionId', ParseUUIDPipe) id: string,
    @AuthedUser() { id: userId }: { id: string },
  ): Promise<void> {
    return this.sessions.deleteSession({ id, userId });
  }
}
