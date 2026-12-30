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
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { FILE_EXTENSIONS, Multipart, RenameAttachmentDto, UseMultipartBody } from '../../framework/files';
import type { Impersonation } from '../../shared/policies/personal-content.policies';
import type { RoleEnum } from '../../shared/role.enum';
import { AuthedUser, HasRole } from '../../simple-auth';

import { DetailedSyntheseDto } from './infrastructure/queries/detail-synthese.query';
import { GeneratedSyntheseAttachmentPublicUrlDto } from './infrastructure/queries/get-synthese-attachment-url.query';
import { ListedSyntheseReadersDto } from './infrastructure/queries/list-synthese-readers.query';
import {
  AttachSyntheseFilesDto,
  CreatedSyntheseDto,
  DetachSyntheseFilesQueryDto,
  IncludedFilesInSyntheseContentDto,
  IncludeFilesInSyntheseContentDto,
  UpdateSyntheseReadersListDto,
  WriteSyntheseContentDto,
} from './infrastructure/synthese.dto';
import { SyntheseService } from './infrastructure/synthese.service';
import { SyntheseFilter } from './synthese.filter';

@ApiTags('Syntheses')
@ApiParam({ format: 'uuid', name: 'sessionId', type: 'string' })
@ApiParam({ format: 'uuid', name: 'nominationFileId', type: 'string' })
@UseInterceptors(SyntheseFilter)
@Controller('/api/sessions/v2/:sessionId/files/:nominationFileId/synthese')
export class SyntheseController {
  constructor(private readonly syntheses: SyntheseService) {}

  @Post()
  @HasRole('SECRETARIAT_GENERAL')
  @ZodResponse({ status: HttpStatus.CREATED, type: CreatedSyntheseDto })
  createSynthese(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
  ): Promise<CreatedSyntheseDto> {
    return this.syntheses.create({ nominationFileId, sessionId });
  }

  @Post('/attachments')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/files/${request.params.nominationFileId}/synthese/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: AttachSyntheseFilesDto,
  })
  async attachSyntheseFiles(
    @AuthedUser() user: { id: string; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Body() body: Multipart<typeof AttachSyntheseFilesDto>,
  ): Promise<void> {
    await this.syntheses.attachFiles({
      fileIds: body.files.map(({ id }) => id),
      nominationFileId,
      sessionId,
      user,
    });
  }

  @Delete('/attachments')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  async detachSyntheseFiles(
    @AuthedUser() user: { id: string; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Query(ZodValidationPipe) { fileIds }: DetachSyntheseFilesQueryDto,
  ): Promise<void> {
    await this.syntheses.detachFiles({
      fileIds,
      nominationFileId,
      sessionId,
      user,
    });
  }

  @Patch('/attachments/:fileId')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async renameSyntheseAttachment(
    @AuthedUser() user: { id: string; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Body() { name }: RenameAttachmentDto,
  ): Promise<void> {
    await this.syntheses.renameFile({ fileId, name, nominationFileId, sessionId, user });
  }

  @Post('/screenshots')
  @HasRole('SECRETARIAT_GENERAL')
  @UseMultipartBody({
    destination: ({ request, id, mimetype }) =>
      `sessions/${request.params.sessionId}/files/${request.params.nominationFileId}/synthese/${id}.${FILE_EXTENSIONS[mimetype]}`,
    schema: IncludeFilesInSyntheseContentDto,
  })
  @ZodResponse({
    status: HttpStatus.OK,
    type: IncludedFilesInSyntheseContentDto,
  })
  async includeFilesInContent(
    @AuthedUser() user: { id: string; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Body() { files }: Multipart<typeof IncludeFilesInSyntheseContentDto>,
  ): Promise<IncludedFilesInSyntheseContentDto> {
    return this.syntheses.includeFilesIntoContent({
      files,
      nominationFileId,
      sessionId,
      user,
    });
  }

  @Put('/content')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async writeSynthese(
    @AuthedUser() user: { id: string; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Body() body: WriteSyntheseContentDto,
  ): Promise<void> {
    await this.syntheses.writeContent({
      content: body.content,
      nominationFileId,
      sessionId,
      user,
    });
  }

  @Put('/readers')
  @HasRole('SECRETARIAT_GENERAL')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  async updateSyntheseReadersList(
    @AuthedUser() user: { id: string },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Body() { readerIds }: UpdateSyntheseReadersListDto,
  ): Promise<void> {
    await this.syntheses.updateReadersList({
      nominationFileId,
      readerIds,
      sessionId,
      userId: user.id,
    });
  }

  @Get('/attachments/:fileId/url')
  @HasRole()
  @ZodResponse({
    status: HttpStatus.OK,
    type: GeneratedSyntheseAttachmentPublicUrlDto,
  })
  generateAttachmentPublicUrl(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ): Promise<GeneratedSyntheseAttachmentPublicUrlDto> {
    return this.syntheses.generateSyntheseAttachmentPublicUrl({
      fileId,
      nominationFileId,
      sessionId,
      user,
    });
  }

  @Get()
  @HasRole()
  @ZodResponse({ status: HttpStatus.OK, type: DetailedSyntheseDto })
  detailSynthese(
    @AuthedUser() user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
  ): Promise<DetailedSyntheseDto> {
    return this.syntheses.detailSynthese({
      impersonation: user.impersonation,
      nominationFileId,
      role: user.role,
      sessionId,
      userId: user.id,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/readers')
  @ZodResponse({ status: HttpStatus.OK, type: ListedSyntheseReadersDto })
  listSyntheseReaders(
    @AuthedUser() user: { id: string },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
  ): Promise<ListedSyntheseReadersDto> {
    return this.syntheses.listReaders({ nominationFileId, sessionId, userId: user.id });
  }
}
