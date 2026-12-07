import type { CallForApplicationsAttachmentType } from './call-for-applications-attachments';

export const PUBLISHED_DOCUMENT_TYPES = ['CALL', 'ANNEX'] as const;
export type PublishedDocumentType = (typeof PUBLISHED_DOCUMENT_TYPES)[number];

const PUBLISHED_DOCUMENT_TYPE_LABELS: Record<PublishedDocumentType, string> = {
  ANNEX: 'Annexe',
  CALL: 'Appel à candidatures',
};

function publishedDocumentTypeOf(id: PublishedDocumentType) {
  return { id, label: PUBLISHED_DOCUMENT_TYPE_LABELS[id] };
}

const PUBLISHED_ATTACHMENT_TYPES: Partial<Record<CallForApplicationsAttachmentType, PublishedDocumentType>> =
  {
    SIGNED_DOCUMENT: 'CALL',
    TEMPLATE_ANNEX: 'ANNEX',
  };

/**
 * the files of a call the CSM website lists and downloads: the version the president signed first, never the pdf the
 * Secrétariat général validated, then the annexes in the order the attachments come. The other attachments stay
 * internal. The list and the download share it, so that a file the list leaves out cannot be downloaded
 */
export function publishedDocumentsOf<File extends { id: string }>(call: {
  attachments: readonly { file: File; type: CallForApplicationsAttachmentType }[];
}): (File & { type: { id: PublishedDocumentType; label: string } })[] {
  return PUBLISHED_DOCUMENT_TYPES.flatMap((published) =>
    call.attachments
      .filter(({ type }) => PUBLISHED_ATTACHMENT_TYPES[type] === published)
      .map(({ file }) => ({ ...file, type: publishedDocumentTypeOf(published) })),
  );
}
