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

import { ListMembersQueryDto } from './infrastructure/dtos/members.dto';
import {
  ExcludeJuridictionsDto,
  ExcludeMagistratsDto,
  UpdateMemberTitreDto,
} from './infrastructure/member.dto';
import { MembersService } from './infrastructure/members.service';
import { DetailedMemberDto } from './infrastructure/queries/details-member.query';
import { PaginatedMemberListItemDto } from './infrastructure/queries/list-members.query';

@Controller('/api/members/v1')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @HasRole('SECRETARIAT_GENERAL')
  @Get()
  @ApiPaginated()
  @UsePipes(ZodValidationPipe)
  @ZodResponse({ type: PaginatedMemberListItemDto, status: HttpStatus.OK })
  listMembers(
    @QueryPagination()
    pagination: Pagination,
    @Query() query: ListMembersQueryDto,
    @AuthedUser() user: { isAdmin: boolean },
  ): Promise<PaginatedMemberListItemDto> {
    return this.members.listMembers({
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
  @ZodResponse({ type: DetailedMemberDto, status: HttpStatus.OK })
  detailsMember(@Param('userId', ParseUUIDPipe) userId: string): Promise<DetailedMemberDto> {
    return this.members.detailsMember({ userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/excluded-jurisdictions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  excludeJuridictions(
    @Param('userId') userId: string,
    @Body() { juridictionIds }: ExcludeJuridictionsDto,
  ): Promise<void> {
    return this.members.excludeJuridictions({ userId, juridictionIds });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/excluded-magistrats')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  excludeMagistrats(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { magistratIds }: ExcludeMagistratsDto,
  ): Promise<void> {
    return this.members.excludeMagistrats({ magistratIds, userId });
  }

  @HasRole('SECRETARIAT_GENERAL')
  @Put('/:userId/titre')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(ZodValidationPipe)
  updateTitre(@Param('userId') userId: string, @Body() { titre }: UpdateMemberTitreDto): Promise<void> {
    return this.members.updateTitre({ titre, userId });
  }
}
