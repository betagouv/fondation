import { Controller, Get, Header, HttpCode, HttpStatus, Param, Put, StreamableFile } from '@nestjs/common';
import { ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import * as time from '../../../utils/time';
// not the index: it reaches this module again through the files controller and the authentication module
import { FILE_MIME_TYPES } from '../../framework/files/mime-type';
import { ApiPaginated, type Pagination, QueryPagination } from '../../framework/pagination';
import type { RoleEnum } from '../../shared/role.enum';
// not the index: the authentication module reads the news of its user
import { AuthedUser, HasRole } from '../../simple-auth/simple-auth.decorator';
import { NEWS_SCREENSHOT_FORMATS } from '../domain/news';
import { NewsService } from '../news.service';

import { ListedNewsEditionsDto } from './queries/list-news-editions.query';

const SCREENSHOT_MIME_TYPES = NEWS_SCREENSHOT_FORMATS.map((format) => FILE_MIME_TYPES[format]);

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

  @Get('/:newsId/screenshot')
  @HasRole()
  // a screenshot only changes with a deployment
  @Header('Cache-Control', `private, max-age=${time.HOURS / time.SECONDS}`)
  @ApiProduces(...SCREENSHOT_MIME_TYPES)
  @ApiResponse({
    content: Object.fromEntries(SCREENSHOT_MIME_TYPES.map((type) => [type, {}])),
    description: 'The screenshot of a published news the reader can read, 404 otherwise',
    status: HttpStatus.OK,
  })
  findNewsScreenshot(
    @AuthedUser() user: { role: RoleEnum },
    @Param('newsId') newsId: string,
  ): Promise<StreamableFile> {
    return this.news.findNewsScreenshot({ newsId, user });
  }

  @Put('/read')
  @HasRole()
  @HttpCode(HttpStatus.NO_CONTENT)
  readNews(
    @AuthedUser() user: { id: string; impersonation?: { impersonatorId: string }; role: RoleEnum },
  ): Promise<void> {
    return this.news.readNews({
      user: { id: user.id, isImpersonated: !!user.impersonation, role: user.role },
    });
  }
}
