import { Injectable } from '@nestjs/common';

import type { Pagination } from '../framework/pagination';
import type { RoleEnum } from '../shared/role.enum';

import {
  ListedNewsEditionsDto,
  ListNewsEditionsQuery,
} from './infrastructure/queries/list-news-editions.query';

@Injectable()
export class NewsService {
  constructor(private readonly listNewsEditionsQuery: ListNewsEditionsQuery) {}

  listNewsEditions(query: {
    pagination: Pagination;
    user: { role: RoleEnum };
  }): Promise<ListedNewsEditionsDto> {
    return this.listNewsEditionsQuery.handle(query);
  }
}
