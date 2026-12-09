import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { ApiPaginated, type Pagination, QueryPagination } from '../../framework/pagination';
import type { RoleEnum } from '../../shared/role.enum';
// not the index: the authentication module reads the news of its user
import { AuthedUser, HasRole } from '../../simple-auth/simple-auth.decorator';
import { NewsService } from '../news.service';

import { ListedNewsEditionsDto } from './queries/list-news-editions.query';

@ApiTags('News')
@Controller('/api/news/v1')
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  @HasRole()
  @ApiPaginated()
  @ZodResponse({ status: HttpStatus.OK, type: ListedNewsEditionsDto })
  listNewsEditions(
    @AuthedUser() user: { role: RoleEnum },
    @QueryPagination() pagination: Pagination,
  ): Promise<ListedNewsEditionsDto> {
    return this.news.listNewsEditions({ pagination, user });
  }
}
