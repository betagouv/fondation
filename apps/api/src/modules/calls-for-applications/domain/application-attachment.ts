import { FILE_MIME_TYPES } from '../../framework/files';

/** 100 Mio, the limit the contract gives in bytes */
export const APPLICATION_ATTACHMENT_MAX_BYTES = 100 * 1_024 * 1_024;

/** the formats of the attachment of an application, named as their extension */
export const APPLICATION_ATTACHMENT_FORMATS = ['doc', 'docx', 'pdf', 'txt'] as const;
export type ApplicationAttachmentFormat = (typeof APPLICATION_ATTACHMENT_FORMATS)[number];

/** the first bytes that tell the format of a file: a text has no NUL byte among them */
export const SIGNATURE_BYTES = 1_024;
const SIGNATURES: Record<Exclude<ApplicationAttachmentFormat, 'txt'>, Buffer> = {
  doc: Buffer.from('d0cf11e0a1b11ae1', 'hex'),
  docx: Buffer.from('504b0304', 'hex'),
  pdf: Buffer.from('%PDF-', 'latin1'),
};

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
  if (format === 'txt') return !head.subarray(0, SIGNATURE_BYTES).includes(0);

  const signature = SIGNATURES[format];
  return head.subarray(0, signature.byteLength).equals(signature);
}
