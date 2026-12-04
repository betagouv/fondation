import { FILE_MIME_TYPES } from '../../framework/files';

/** 100 Mio, the limit the contract gives in bytes */
export const APPLICATION_ATTACHMENT_MAX_BYTES = 100 * 1_024 * 1_024;

/** the formats of the attachment of an application, named as their extension */
export const APPLICATION_ATTACHMENT_FORMATS = ['doc', 'docx', 'pdf', 'txt'] as const;
export type ApplicationAttachmentFormat = (typeof APPLICATION_ATTACHMENT_FORMATS)[number];

/**
 * the first bytes that tell the format of a file: a PDF has its header among them, as its readers accept, and a text
 * no NUL byte, unless a UTF-16 byte order mark starts it
 */
export const SIGNATURE_BYTES = 1_024;
const SIGNATURES = {
  doc: Buffer.from('d0cf11e0a1b11ae1', 'hex'),
  docx: Buffer.from('504b0304', 'hex'),
  pdf: Buffer.from('%PDF-', 'latin1'),
} as const satisfies Record<Exclude<ApplicationAttachmentFormat, 'txt'>, Buffer>;
const UTF_16_BYTE_ORDER_MARKS = [Buffer.from('fffe', 'hex'), Buffer.from('feff', 'hex')];

export class FileTooLarge extends Error {}
export class UnsupportedFormat extends Error {}

/** the format a `Content-Type` names, its parameters (a charset) and its case aside */
export function formatOf(contentType: string | undefined): ApplicationAttachmentFormat {
  const mimeType = contentType?.split(';')[0]?.trim().toLowerCase();
  const format = APPLICATION_ATTACHMENT_FORMATS.find((f) => FILE_MIME_TYPES[f] === mimeType);
  if (!format) throw new UnsupportedFormat();

  return format;
}

/** whether a file starts as its `Content-Type` says, from its first bytes: an empty file is of no format */
export function hasSignatureOf(format: ApplicationAttachmentFormat, head: Buffer): boolean {
  if (head.byteLength === 0) return false;

  const first = head.subarray(0, SIGNATURE_BYTES);
  if (format === 'txt')
    return UTF_16_BYTE_ORDER_MARKS.some((mark) => startsWith(first, mark)) || !first.includes(0);
  if (format === 'pdf') return first.includes(SIGNATURES.pdf);

  return startsWith(first, SIGNATURES[format]);
}

function startsWith(head: Buffer, signature: Buffer): boolean {
  return head.subarray(0, signature.byteLength).equals(signature);
}
