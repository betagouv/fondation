import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import type { RoleEnum } from '../shared/role.enum';
import { AuthedUser, HasRole } from '../simple-auth';

import { ListedMagistratObservationsDto } from './infrastructure/queries/list-magistrat-observations.query';
import { ListedMagistratPropositionsDto } from './infrastructure/queries/list-magistrat-propositions.query';
import { MagistratHistoryService } from './magistrat-history.service';

@ApiTags('Magistrats')
@Controller('/api/magistrats/v1')
export class MagistratHistoryController {
  constructor(private readonly history: MagistratHistoryService) {}

  @Get('/:magistratId/propositions')
  @HasRole()
  @ApiPaginated()
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedMagistratPropositionsDto,
  })
  listMagistratPropositions(
    @AuthedUser() user: { role: RoleEnum },
    @Param('magistratId') magistratId: string,
    @QueryPagination({ defaultLimit: 5 }) pagination: Pagination,
  ): Promise<ListedMagistratPropositionsDto> {
    return this.history.listPropositions({ magistratId, pagination, role: user.role });
  }

  @Get('/:magistratId/observations')
  @HasRole()
  @ApiPaginated()
  @ZodResponse({
    status: HttpStatus.OK,
    type: ListedMagistratObservationsDto,
  })
  listMagistratObservations(
    @AuthedUser() user: { role: RoleEnum },
    @Param('magistratId') magistratId: string,
    @QueryPagination({ defaultLimit: 5 }) pagination: Pagination,
  ): Promise<ListedMagistratObservationsDto> {
    return this.history.listObservations({ magistratId, pagination, role: user.role });
  }
}
