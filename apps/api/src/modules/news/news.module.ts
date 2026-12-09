import { Module } from '@nestjs/common';

import { NewsDirectory } from './infrastructure/news-directory';

@Module({ providers: [NewsDirectory] })
export class NewsModule {}
