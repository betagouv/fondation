import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { Db } from '../../framework/database';
import type { RoleEnum } from '../../shared/role.enum';
import { spaceOf } from '../../shared/space';
import { newsFor } from '../domain/news';
import { NewsRead, NewsReader } from '../domain/news-reader';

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
      userId: user.id,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(reader: NewsReader): Promise<void> {
    for (const message of reader.messages) {
      if (message instanceof NewsRead) await this.persistNewsRead(message);
      else assertNever(message);
    }
  }

  private persistNewsRead(message: NewsRead) {
    const { readAt, userId } = message;
    return this.db.tx.newsReading.upsert({
      create: { readAt, userId },
      update: { readAt },
      where: { userId },
    });
  }
}
