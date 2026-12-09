import { z } from 'zod';

import { SPACES } from '../../shared/space';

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
