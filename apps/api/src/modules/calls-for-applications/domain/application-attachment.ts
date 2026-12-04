import { FILE_MIME_TYPES } from '../../framework/files';

/** 100 Mio, the limit the contract gives in bytes */
export const APPLICATION_ATTACHMENT_MAX_BYTES = 100 * 1_024 * 1_024;

/** the formats of the attachment of an application, named as their extension */
export const APPLICATION_ATTACHMENT_FORMATS = ['doc', 'docx', 'pdf', 'txt'] as const;
export type ApplicationAttachmentFormat = (typeof APPLICATION_ATTACHMENT_FORMATS)[number];

export class UnsupportedFormat extends Error {}

/** the format a `Content-Type` names, its parameters (a charset) and its case aside */
export function formatOf(contentType: string | undefined): ApplicationAttachmentFormat {
  const mimeType = contentType?.split(';')[0]?.trim().toLowerCase();
  const format = APPLICATION_ATTACHMENT_FORMATS.find((f) => FILE_MIME_TYPES[f] === mimeType);
  if (!format) throw new UnsupportedFormat();

  return format;
}
