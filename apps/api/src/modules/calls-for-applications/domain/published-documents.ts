import type { CallForApplicationsAttachmentType } from './call-for-applications-attachments';

export const PUBLISHED_DOCUMENT_TYPES = ['TEMPLATE', 'ANNEX'] as const;
export type PublishedDocumentType = (typeof PUBLISHED_DOCUMENT_TYPES)[number];

// « Trame » as the SFD names it, though the glossary keeps the word for the model of a session document
const PUBLISHED_DOCUMENT_TYPE_LABELS: Record<PublishedDocumentType, string> = {
  ANNEX: 'Annexe',
  TEMPLATE: 'Trame',
};

function publishedDocumentTypeOf(id: PublishedDocumentType) {
  return { id, label: PUBLISHED_DOCUMENT_TYPE_LABELS[id] };
}

/**
 * the files of a call the CSM website lists and downloads, the template first: the pdf the Secrétariat général
 * validated, none while the document is a draft. Then its annexes, in the order the attachments come; the other
 * attachments and the signed document stay internal. The list and the download share it, so that a file the list
 * leaves out cannot be downloaded
 */
export function publishedDocumentsOf<File extends { id: string }>(call: {
  attachments: readonly { file: File; type: CallForApplicationsAttachmentType }[];
  document: { pdf: File | null } | null;
}): (File & { type: { id: PublishedDocumentType; label: string } })[] {
  const template = call.document?.pdf;
  const annexes = call.attachments
    .filter(({ type }) => type === 'TEMPLATE_ANNEX')
    .map(({ file }) => ({ ...file, type: publishedDocumentTypeOf('ANNEX') }));
  return [...(template ? [{ ...template, type: publishedDocumentTypeOf('TEMPLATE') }] : []), ...annexes];
}
