import { Controller, ForbiddenException, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import type { RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import { ListedMembreSessionRapportsDto } from './infrastructure/queries/list-membre-session-rapports.query';
import { FoundNominationFileMembresRapportDto } from './infrastructure/queries/search-nomination-file-membres-rapport.query';
import { RapportService } from './rapport.service';

@ApiTags('Membres')
@Controller('/api/membres/v1')
export class MembreRapportsController {
  constructor(private readonly rapports: RapportService) {}

  @HasRole()
  @Get('/:userId/sessions/transparence/garde-des-sceaux/:sessionId/rapports')
  @ZodResponse({ status: HttpStatus.OK, type: ListedMembreSessionRapportsDto })
  listMembreSessionRapports(
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @AuthedUser() authUser: { id: string; role: RoleEnum },
  ): Promise<ListedMembreSessionRapportsDto> {
    if (userId !== authUser.id) throw new ForbiddenException();

    return this.rapports.listMembreSessionRapports({ sessionId, user: authUser });
  }

  @HasRole()
  @Get('/:userId/sessions/transparence/garde-des-sceaux/:sessionId/files/:nominationFileId/rapports')
  @ZodResponse({ status: HttpStatus.OK, type: FoundNominationFileMembresRapportDto })
  searchNominationFileMembresRapport(
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @Param('nominationFileId') nominationFileId: string,
    @AuthedUser() authUser: { id: string },
  ): Promise<FoundNominationFileMembresRapportDto> {
    if (userId !== authUser.id) throw new ForbiddenException();

    return this.rapports.searchNominationFileMembresRapport({ nominationFileId, sessionId, userId });
  }
}
