import { Injectable } from '@nestjs/common';

import type { ListedActionLogFiltersDto, ListedActionLogsDto } from './infrastructure/action-log.dto';
import { ListActionLogFiltersQuery } from './infrastructure/queries/list-action-log-filters.query';
import { type ActionLogsListing, ListActionLogsQuery } from './infrastructure/queries/list-action-logs.query';

@Injectable()
export class ActionLogService {
  constructor(
    private readonly listActionLogsQuery: ListActionLogsQuery,
    private readonly listActionLogFiltersQuery: ListActionLogFiltersQuery,
  ) {}

  list(query: ActionLogsListing): Promise<ListedActionLogsDto> {
    return this.listActionLogsQuery.handle(query);
  }

  listFilters(): Promise<ListedActionLogFiltersDto> {
    return this.listActionLogFiltersQuery.handle();
  }
}
