import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import type { Impersonation } from '../../shared/policies/personal-content.policies';
import { MEMBRE_ROLES, type RoleEnum } from '../../shared/role.enum';
import { AuthedUser, HasRole } from '../../simple-auth';

import { WriteNominationFileMembreMemoDto } from './infrastructure/dtos/nomination-file.dto';
import { ListedMembreSessionsDto } from './infrastructure/queries/list-membre-sessions.query';
import { TransparenceExceptionFilter } from './infrastructure/transparence.filter';
import { TransparenceService } from './infrastructure/transparence.service';

@ApiTags('Membres')
@Controller('/api/membres/v1')
@UseInterceptors(TransparenceExceptionFilter)
export class MembreSessionsController {
  constructor(private readonly sessions: TransparenceService) {}

  @HasRole()
  @Get('/:userId/sessions/transparence/garde-des-sceaux')
  @ZodResponse({ status: HttpStatus.OK, type: ListedMembreSessionsDto })
  listMembreSessions(
    @Param('userId') userId: string,
    @AuthedUser() authUser: { id: string; role: RoleEnum },
  ): Promise<ListedMembreSessionsDto> {
    if (userId !== authUser.id) throw new ForbiddenException();

    return this.sessions.listMembreSessions({ typeDeSaisine: 'TRANSPARENCE_GDS', user: authUser });
  }

  @HasRole(...MEMBRE_ROLES)
  @Put('/:userId/sessions/transparence/garde-des-sceaux/:sessionId/files/:nominationFileId/memo')
  @HttpCode(HttpStatus.NO_CONTENT)
  async writeNominationFileMembreMemo(
    @AuthedUser() authedUser: {
      id: string;
      impersonation: Impersonation | undefined;
      role: RoleEnum;
    },
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @Param('nominationFileId') nominationFileId: string,
    @Body() { memo }: WriteNominationFileMembreMemoDto,
  ) {
    if (authedUser.id !== userId) throw new ForbiddenException();

    await this.sessions.writeNominationFileMembreMemo({
      memo,
      nominationFileId,
      sessionId,
      user: authedUser,
    });
  }
}
