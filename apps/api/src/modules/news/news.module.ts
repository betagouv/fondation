import { Module } from '@nestjs/common';

import { NEWS_PATH, NewsDirectory } from './infrastructure/news-directory';
import { NewsReaderRepository } from './infrastructure/news-reader.repository';
import { NewsController } from './infrastructure/news.controller';
import { FindNewsScreenshotQuery } from './infrastructure/queries/find-news-screenshot.query';
import { ListNewsEditionsQuery } from './infrastructure/queries/list-news-editions.query';
import { NewsService } from './news.service';

@Module({
  controllers: [NewsController],
  exports: [NewsService],
  providers: [
    FindNewsScreenshotQuery,
    ListNewsEditionsQuery,
    NewsDirectory,
    NewsReaderRepository,
    NewsService,
    { provide: NEWS_PATH, useValue: NewsDirectory.PATH },
  ],
})
export class NewsModule {}
