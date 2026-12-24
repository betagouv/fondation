import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Put, UsePipes } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';

import { HasRole } from '../../simple-auth';
import { AdministrationService } from '../administration.service';

import { UpdateUserTitreDeDeportDto } from './dto/administration.dto';

/** the secretariat's door to a member's titre de déport, handled here for the draft official reports to follow it */
@ApiTags('Members')
@Controller('/api/members/v1')
export class MemberTitreDeDeportController {
  constructor(private readonly administration: AdministrationService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/titre-de-deport')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateTitreDeDeport(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { titreDeDeport }: UpdateUserTitreDeDeportDto,
  ): Promise<void> {
    return this.administration.updateMemberTitreDeDeport({ titreDeDeport, userId });
  }
}
