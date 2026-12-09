import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { FILE_MIME_TYPES, filenameToMimeType } from '../../../framework/files/mime-type';
import type { RoleEnum } from '../../../shared/role.enum';
import { canReadSpace } from '../../../shared/space';
import { NewsDirectory } from '../news-directory';

@Injectable()
export class FindNewsScreenshotQuery {
  constructor(
    private readonly db: Db,
    private readonly directory: NewsDirectory,
  ) {}

  /**
   * any space the reader can read, not only its own: an <img> sends no X-Impersonation-Id,
   * so the secretariat impersonating a member downloads the member's screenshots as itself
   */
  async handle(query: { newsId: string; user: { role: RoleEnum } }): Promise<StreamableFile> {
    const news = this.directory.news.get(query.newsId);
    const screenshot = news?.screenshot;
    if (!screenshot || !news.audiences.some((audience) => canReadSpace(audience, query.user)))
      throw new NotFoundException();

    const publication = await this.db.tx.newsPublication.findUnique({
      select: { newsId: true } satisfies Prisma.NewsPublicationSelect,
      where: { newsId: query.newsId },
    });
    if (!publication) throw new NotFoundException();

    return new StreamableFile(await this.directory.readScreenshot(screenshot.file), {
      type: filenameToMimeType(screenshot.file) ?? FILE_MIME_TYPES.bin,
    });
  }
}
