export const PropositionAttachmentTypeEnum = {
  AUTRE: 'AUTRE',
  FICHE_DE_JURIDICTION: 'FICHE_DE_JURIDICTION',
  NOTE_INTENTION: 'NOTE_INTENTION',
} as const;
export type PropositionAttachmentTypeEnum =
  (typeof PropositionAttachmentTypeEnum)[keyof typeof PropositionAttachmentTypeEnum];
