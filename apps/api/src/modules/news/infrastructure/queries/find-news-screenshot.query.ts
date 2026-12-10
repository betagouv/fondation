import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { FILE_MIME_TYPES, filenameToMimeType } from '../../../framework/files/mime-type';
import type { RoleEnum } from '../../../shared/role.enum';
import { screenshotFor } from '../../domain/news';
import { NewsDirectory } from '../news-directory';

@Injectable()
export class FindNewsScreenshotQuery {
  constructor(
    private readonly db: Db,
    private readonly directory: NewsDirectory,
  ) {}

  async handle(query: { newsId: string; user: { role: RoleEnum } }): Promise<StreamableFile> {
    const publication = await this.db.tx.newsPublication.findUnique({
      select: { newsId: true } satisfies Prisma.NewsPublicationSelect,
      where: { newsId: query.newsId },
    });
    const screenshot = screenshotFor({
      isPublished: !!publication,
      news: this.directory.news.get(query.newsId),
      reader: query.user,
    });
    if (!screenshot) throw new NotFoundException();

    return new StreamableFile(await this.directory.readScreenshot(screenshot.file), {
      type: filenameToMimeType(screenshot.file) ?? FILE_MIME_TYPES.bin,
    });
  }
}
