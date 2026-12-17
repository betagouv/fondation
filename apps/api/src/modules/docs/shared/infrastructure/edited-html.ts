import { z } from 'zod';

import { webUrl } from '../../../../utils/rich-text-html';
import { type AttributesByTag, sanitizeHtml } from '../../../../utils/sanitize-html';

const EDITOR_TAGS: AttributesByTag = new Map([
  ['a', new Map([['href', webUrl]])],
  ...['br', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ol', 'p', 'strong', 'ul'].map(
    (tag) => [tag, new Map()] as const,
  ),
]);

/** what the document editors write: their tags with only the address of a link and the rest unwrapped to its text */
export function sanitizeEditedHtml(html: string): string {
  return sanitizeHtml(html, EDITOR_TAGS);
}

export const editedHtml = z.string().transform(sanitizeEditedHtml);
