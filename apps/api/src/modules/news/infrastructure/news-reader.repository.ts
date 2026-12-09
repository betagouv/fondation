import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { Db } from '../../framework/database';
import type { RoleEnum } from '../../shared/role.enum';
import { spaceOf } from '../../shared/space';
import { newsFor } from '../domain/news';
import { NewsReader } from '../domain/news-reader';

import { NewsDirectory } from './news-directory';

@Injectable()
export class NewsReaderRepository {
  constructor(
    private readonly db: Db,
    private readonly directory: NewsDirectory,
  ) {}

  async find(user: { id: string; role: RoleEnum }): Promise<NewsReader> {
    const { createdAt, newsReading } = await this.db.tx.user.findUniqueOrThrow({
      select: { createdAt: true, newsReading: { select: { readAt: true } } } satisfies Prisma.UserSelect,
      where: { id: user.id },
    });
    const { _max } = await this.db.tx.newsPublication.aggregate({
      _max: { publishedAt: true },
      where: { newsId: { in: [...newsFor(spaceOf(user), this.directory.news).keys()] } },
    });

    return NewsReader.from({
      createdAt,
      lastPublishedAt: _max.publishedAt,
      readAt: newsReading?.readAt ?? null,
    });
  }
}
