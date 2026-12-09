import { z } from 'zod';

import type { RoleEnum } from '../../shared/role.enum';
import { canReadSpace, type Space, SPACES } from '../../shared/space';

export const NEWS_AUDIENCES = SPACES;
export const NEWS_CATEGORIES = ['FEATURE', 'IMPROVEMENT', 'FIX'] as const;
export const NEWS_SCREENSHOT_FORMATS = ['jpg', 'png', 'webp'] as const;

/** a file of apps/api/news, written in the pull request that ships the change it announces */
export const newsSchema = z.strictObject({
  audiences: z
    .array(z.enum(NEWS_AUDIENCES))
    .nonempty()
    .refine((audiences) => new Set(audiences).size === audiences.length, 'each audience appears once'),
  category: z.enum(NEWS_CATEGORIES),
  help: z.literal(true).optional(),
  route: z
    .string()
    .regex(/^\/[\w/-]*$/, 'a route of the client, without parameter')
    .optional(),
  screenshot: z
    .strictObject({
      alt: z.string().trim().min(1),
      file: z
        .string()
        .regex(
          new RegExp(`^[\\w-]+\\.(${NEWS_SCREENSHOT_FORMATS.join('|')})$`),
          'an image next to the news file',
        ),
    })
    .optional(),
  text: z
    .string()
    .trim()
    .min(1)
    .refine((text) => text.split('**').length % 2 === 1, 'each bold ** is closed'),
});

export type News = z.infer<typeof newsSchema>;

/**
 * the news written for a space, by id. Only the files of the build count: a news whose file was deleted
 * stays published in the database but is neither listed nor counted as unread
 */
export function newsFor(space: Space, news: ReadonlyMap<string, News>): Map<string, News> {
  return new Map([...news].filter(([, item]) => item.audiences.includes(space)));
}

/**
 * the screenshot a reader may download, null when it may not: the news must be published and written for
 * any space the reader can read, not only its own. An <img> sends no X-Impersonation-Id, so the secretariat
 * impersonating a member downloads the member's screenshots as itself
 */
export function screenshotFor(query: {
  isPublished: boolean;
  news: News | undefined;
  reader: { role: RoleEnum };
}): NonNullable<News['screenshot']> | null {
  const { isPublished, news, reader } = query;
  if (!isPublished || !news?.audiences.some((audience) => canReadSpace(audience, reader))) return null;

  return news.screenshot ?? null;
}
