import type { AppelACandidaturesAttachmentType } from './appel-a-candidatures-attachments';

export const PUBLISHED_DOCUMENT_TYPES = ['APPEL', 'ANNEX'] as const;
export type PublishedDocumentType = (typeof PUBLISHED_DOCUMENT_TYPES)[number];

const PUBLISHED_DOCUMENT_TYPE_LABELS: Record<PublishedDocumentType, string> = {
  ANNEX: 'Annexe',
  APPEL: 'Appel à candidatures',
};

function publishedDocumentTypeOf(id: PublishedDocumentType) {
  return { id, label: PUBLISHED_DOCUMENT_TYPE_LABELS[id] };
}

const PUBLISHED_ATTACHMENT_TYPES: Partial<Record<AppelACandidaturesAttachmentType, PublishedDocumentType>> = {
  SIGNED_DOCUMENT: 'APPEL',
  TEMPLATE_ANNEX: 'ANNEX',
};

/**
 * The list and the download share this rule: a file the list leaves out cannot be downloaded. The pdf the Secrétariat
 * général validated is never among them
 */
export function publishedDocumentsOf<File extends { id: string }>(appel: {
  attachments: readonly { file: File; type: AppelACandidaturesAttachmentType }[];
}): (File & { type: { id: PublishedDocumentType; label: string } })[] {
  return PUBLISHED_DOCUMENT_TYPES.flatMap((published) =>
    appel.attachments
      .filter(({ type }) => PUBLISHED_ATTACHMENT_TYPES[type] === published)
      .map(({ file }) => ({ ...file, type: publishedDocumentTypeOf(published) })),
  );
}
