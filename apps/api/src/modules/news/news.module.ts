import { Module } from '@nestjs/common';

import { NEWS_PATH, NewsDirectory } from './infrastructure/news-directory';
import { NewsController } from './infrastructure/news.controller';
import { ListNewsEditionsQuery } from './infrastructure/queries/list-news-editions.query';
import { NewsService } from './news.service';

@Module({
  controllers: [NewsController],
  exports: [NewsService],
  providers: [
    ListNewsEditionsQuery,
    NewsDirectory,
    NewsService,
    { provide: NEWS_PATH, useValue: NewsDirectory.PATH },
  ],
})
export class NewsModule {}
