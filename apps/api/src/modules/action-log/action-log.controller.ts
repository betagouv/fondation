import { Controller, Get, HttpStatus, Query, UsePipes } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse, ZodValidationPipe } from 'nestjs-zod';

import { ApiPaginated, type Pagination, QueryPagination } from '../framework/pagination';
import { HasRole } from '../simple-auth';

import { ActionLogService } from './action-log.service';
import {
  ListActionLogsQueryDto,
  ListedActionLogFiltersDto,
  ListedActionLogsDto,
} from './infrastructure/action-log.dto';

@ApiTags('ActionLogs')
@Controller('/api/action-logs/v1')
export class ActionLogController {
  constructor(private readonly actionLog: ActionLogService) {}

  @Get()
  @HasRole('ADMIN')
  @UsePipes(ZodValidationPipe)
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedActionLogsDto })
  listActionLogs(
    @QueryPagination() pagination: Pagination,
    @Query() query: ListActionLogsQueryDto,
  ): Promise<ListedActionLogsDto> {
    return this.actionLog.list({
      actions: query.actions ?? [],
      kinds: query.kinds ?? [],
      pagination,
      period: query.period,
      personIds: query.personIds ?? [],
      sessionIds: query.sessionIds ?? [],
    });
  }

  @Get('/filters')
  @HasRole('ADMIN')
  @ZodResponse({ status: HttpStatus.OK, type: ListedActionLogFiltersDto })
  listActionLogFilters(): Promise<ListedActionLogFiltersDto> {
    return this.actionLog.listFilters();
  }
}
