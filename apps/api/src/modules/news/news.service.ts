import { Injectable, StreamableFile } from '@nestjs/common';

import type { Pagination } from '../framework/pagination';
import type { RoleEnum } from '../shared/role.enum';

import { FindNewsScreenshotQuery } from './infrastructure/queries/find-news-screenshot.query';
import {
  ListedNewsEditionsDto,
  ListNewsEditionsQuery,
} from './infrastructure/queries/list-news-editions.query';

@Injectable()
export class NewsService {
  constructor(
    private readonly findNewsScreenshotQuery: FindNewsScreenshotQuery,
    private readonly listNewsEditionsQuery: ListNewsEditionsQuery,
  ) {}

  findNewsScreenshot(query: { newsId: string; user: { role: RoleEnum } }): Promise<StreamableFile> {
    return this.findNewsScreenshotQuery.handle(query);
  }

  listNewsEditions(query: {
    pagination: Pagination;
    user: { role: RoleEnum };
  }): Promise<ListedNewsEditionsDto> {
    return this.listNewsEditionsQuery.handle(query);
  }
}
