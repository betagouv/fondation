import { Controller, Get, HttpStatus, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import type { RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import { FoundPriorFollowUpsDto } from './infrastructure/queries/find-prior-follow-ups.query';
import { ObservationService } from './observation.service';

// beside the observations of the dossier, not under them: their `/:observationId` route would take the segment
@ApiTags('Observations')
@Controller('/api/sessions/v2/:sessionId/files/:nominationFileId/prior-follow-ups')
export class NominationFilePriorFollowUpsController {
  constructor(private readonly observations: ObservationService) {}

  @Get()
  @HasRole()
  @ZodResponse({ status: HttpStatus.OK, type: FoundPriorFollowUpsDto })
  findPriorFollowUps(
    @AuthedUser() user: { role: RoleEnum },
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('nominationFileId', ParseUUIDPipe) nominationFileId: string,
  ): Promise<FoundPriorFollowUpsDto> {
    return this.observations.findPriorFollowUps({ nominationFileId, role: user.role, sessionId });
  }
}
