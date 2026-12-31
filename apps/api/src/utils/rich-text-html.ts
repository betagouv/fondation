import { load } from 'cheerio';
import { z } from 'zod';

import { type AttributeRule, type AttributesByTag, sanitizeHtml } from './sanitize-html';

const anyValue: AttributeRule = () => true;
const color: AttributeRule = (value) =>
  /^color:\s*([a-z]+|#[\da-f]{3,8}|(rgb|hsl)a?\([\d\s.,%/a-z]+\))\s*;?$/i.test(value);
const dimension: AttributeRule = (value) => /^\d+(\.\d+)?$/.test(value);
const integer: AttributeRule = (value) => /^-?\d+$/.test(value);
const listType: AttributeRule = (value) => /^[1aAiI]$/.test(value);
const sectionAnchor: AttributeRule = (value) => /^#[\w-]+$/.test(value);
const sectionId: AttributeRule = (value) => /^[\w-]+$/.test(value);
export const webUrl: AttributeRule = (value) =>
  ['http:', 'https:'].includes(URL.parse(value)?.protocol ?? '');
const mailAddress: AttributeRule = (value) => URL.parse(value)?.protocol === 'mailto:';

const preload: AttributeRule = (value) => /^(auto|metadata|none)$/.test(value);
const calloutKind: AttributeRule = (value) => /^(tip|warning)$/.test(value);

const noAttribute: ReadonlyMap<string, AttributeRule> = new Map();
const titleAttributes: ReadonlyMap<string, AttributeRule> = new Map([['data-id', sectionId]]);
const cellAttributes: ReadonlyMap<string, AttributeRule> = new Map([
  ['colspan', integer],
  ['rowspan', integer],
]);

const ATTRIBUTES_BY_TEXT_TAG: AttributesByTag = new Map([
  ['em', noAttribute],
  ['h1', noAttribute],
  ['h2', noAttribute],
  ['h3', noAttribute],
  [
    'img',
    new Map([
      ['alt', anyValue],
      ['data-file-id', anyValue],
      ['data-file-name', anyValue],
      ['height', dimension],
      ['src', webUrl],
      ['title', anyValue],
      ['width', dimension],
    ]),
  ],
  ['li', noAttribute],
  ['mark', noAttribute],
  [
    'ol',
    new Map([
      ['start', integer],
      ['type', listType],
    ]),
  ],
  ['p', noAttribute],
  ['span', new Map([['style', color]])],
  ['strong', noAttribute],
  ['u', noAttribute],
  ['ul', noAttribute],
]);

// the links, tables and videos of a help page stay out of the rapports, synthèses and comments of the membres
const ATTRIBUTES_BY_PAGE_TAG: AttributesByTag = new Map([
  ...ATTRIBUTES_BY_TEXT_TAG,
  ['a', new Map([['href', (value) => webUrl(value) || mailAddress(value) || sectionAnchor(value)]])],
  ['aside', new Map([['data-kind', calloutKind]])],
  ['h1', titleAttributes],
  ['h2', titleAttributes],
  ['h3', titleAttributes],
  ['hr', noAttribute],
  ['table', noAttribute],
  ['tbody', noAttribute],
  ['td', cellAttributes],
  ['th', cellAttributes],
  ['thead', noAttribute],
  ['tr', noAttribute],
  [
    'video',
    new Map([
      ['controls', anyValue],
      ['data-file-id', anyValue],
      ['data-file-name', anyValue],
      ['preload', preload],
      ['src', webUrl],
    ]),
  ],
]);

export function fileIdsReferencedIn(html: string): Set<string> {
  const $ = load(html, null, false);

  return new Set(
    $('[data-file-id]')
      .map((_, element) => $(element).attr('data-file-id'))
      .get()
      .filter((id): id is string => !!id),
  );
}

export function removeForeignMedia(
  html: string,
  fileIds: ReadonlySet<string>,
): { html: string; removedCount: number } {
  const $ = load(html, null, false);
  const foreign = $('img, video').filter((_, element) => !fileIds.has($(element).attr('data-file-id') ?? ''));
  foreign.remove();

  return { html: $.html(), removedCount: foreign.length };
}

/** mirrors the rich text editor: a tag it does not write is unwrapped to its text rather than dropped */
export function sanitizeRichTextHtml(html: string): string {
  return sanitizeHtml(html, ATTRIBUTES_BY_TEXT_TAG);
}

export function sanitizeRichPageHtml(html: string): string {
  return sanitizeHtml(html, ATTRIBUTES_BY_PAGE_TAG);
}

export const richTextHtml = z.string().transform(sanitizeRichTextHtml);

export const richPageHtml = z.string().transform(sanitizeRichPageHtml);
