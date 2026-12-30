import z from 'zod';

import type { CommentPreview } from '../domain/poste-comment';

export const commentPreviewSchema = z.object({
  isCut: z.boolean(),
  text: z.string(),
}) satisfies z.ZodType<CommentPreview>;
