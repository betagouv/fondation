import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { ApiPaginated, Pagination, QueryPagination } from '../framework/pagination';
import { AuthedUser, HasRole } from '../simple-auth';

import { ListMembresQueryDto } from './infrastructure/dtos/membres.dto';
import {
  ExcludeJuridictionsDto,
  ExcludeMagistratsDto,
  UpdateMembreTitreDto,
} from './infrastructure/membre.dto';
import { MembresService } from './infrastructure/membres.service';
import { DetailedMembreDto } from './infrastructure/queries/details-membre.query';
import { PaginatedMembreListItemDto } from './infrastructure/queries/list-membres.query';

@Controller('/api/membres/v1')
export class MembresController {
  constructor(private readonly membres: MembresService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get()
  @ApiPaginated()
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: PaginatedMembreListItemDto, status: HttpStatus.OK })
  listMembres(
    @QueryPagination()
    pagination: Pagination,
    @Query() query: ListMembresQueryDto,
    @AuthedUser() user: { isAdmin: boolean },
  ): Promise<PaginatedMembreListItemDto> {
    return this.membres.listMembres({
      pagination,
      formations: query.formations,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      statuses: query.statuses,
      user,
    });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Get('/:userId')
  @ZodResponse({ type: DetailedMembreDto, status: HttpStatus.OK })
  detailsMembre(@Param('userId', ParseUUIDPipe) userId: string): Promise<DetailedMembreDto> {
    return this.membres.detailsMembre({ userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/excluded-juridictions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  excludeJuridictions(
    @Param('userId') userId: string,
    @Body() { juridictionIds }: ExcludeJuridictionsDto,
  ): Promise<void> {
    return this.membres.excludeJuridictions({ userId, juridictionIds });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/excluded-magistrats')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  excludeMagistrats(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { magistratIds }: ExcludeMagistratsDto,
  ): Promise<void> {
    return this.membres.excludeMagistrats({ magistratIds, userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/titre')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateTitre(@Param('userId') userId: string, @Body() { titre }: UpdateMembreTitreDto): Promise<void> {
    return this.membres.updateTitre({ titre, userId });
  }
}
