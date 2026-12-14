import { Inject, Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { API_CONFIG_TOKEN, ApiConfig } from '../../../framework/config';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, pageOf, paginate, Pagination } from '../../../framework/pagination';
import type { RoleEnum } from '../../../shared/role.enum';
import { spaceOf } from '../../../shared/space';
import { NEWS_CATEGORIES } from '../../domain/news';
import { editionsOf, NEWS_CATEGORY_LABELS } from '../../domain/news-edition';
import { NewsDirectory } from '../news-directory';

@Injectable()
export class ListNewsEditionsQuery {
  constructor(
    private readonly db: Db,
    private readonly directory: NewsDirectory,
    @Inject(API_CONFIG_TOKEN) private readonly config: ApiConfig,
  ) {}

  /** read whole: the editions are made of the publications, a few per deployment */
  async handle(query: { pagination: Pagination; user: { role: RoleEnum } }): Promise<ListedNewsEditionsDto> {
    const publications = await this.db.tx.newsPublication.findMany({
      select: { newsId: true, publishedAt: true } satisfies Prisma.NewsPublicationSelect,
      where: { newsId: { in: [...this.directory.news.keys()] } },
    });
    const editions = editionsOf(publications, this.directory.news, spaceOf(query.user));

    return paginate({
      items: pageOf(editions, query.pagination).map(({ previousEdition, publishedOn, sections }) => ({
        previousEdition: previousEdition ? { publishedOn: previousEdition.publishedOn.toJson() } : null,
        publishedOn: publishedOn.toJson(),
        sections: sections.map(({ category, news }) => ({
          category: { id: category, label: NEWS_CATEGORY_LABELS[category] },
          news: news.map(({ help, id, route, screenshot, text }) => ({
            help: !!help,
            id,
            route: route ?? null,
            screenshot: screenshot
              ? { alt: screenshot.alt, url: `${this.config.originUrl}/api/news/v1/${id}/screenshot` }
              : null,
            text,
          })),
        })),
      })),
      pagination: query.pagination,
      totalCount: editions.length,
    });
  }
}

/** the news a deployment published, merged by day of Paris; the client writes the title, the greeting and the footer */
export class ListedNewsEditionsDto extends createPaginatedZodDto(
  z.object({
    /** the edition before it among those of the reader, null for the oldest: the greeting dates the news from it */
    previousEdition: z.object({ publishedOn: dateOnlyJsonSchema }).nullable(),
    publishedOn: dateOnlyJsonSchema,
    /** the categories in their order, an empty one left out */
    sections: z.array(
      z.object({
        category: z.object({ id: z.enum(NEWS_CATEGORIES), label: z.string() }),
        news: z.array(
          z.object({
            /** whether the help center of the reader's space describes it */
            help: z.boolean(),
            /** the file name, such as FON-891 */
            id: z.string(),
            /** a path of the client, without parameter, to the screen it concerns */
            route: z.string().nullable(),
            /** an absolute url, for an <img> of the client */
            screenshot: z.object({ alt: z.string(), url: z.string() }).nullable(),
            /** plain text, where only **…** marks bold */
            text: z.string(),
          }),
        ),
      }),
    ),
  }),
) {}
