import { useIntl } from 'react-intl';

import { assertNever } from '@/utils/types.util';
import type { UploadPropositionAttachmentsDto } from '@api/types';

export type PropositionAttachmentTypeEnum = UploadPropositionAttachmentsDto['form']['type'];

export const PROPOSITION_ATTACHMENT_TYPES = [
  'FICHE_DE_JURIDICTION',
  'NOTE_INTENTION',
  'AUTRE',
] as const satisfies readonly PropositionAttachmentTypeEnum[];

export function usePropositionAttachmentTypeLabel() {
  const { formatMessage } = useIntl();

  return (type: PropositionAttachmentTypeEnum): string => {
    switch (type) {
      case 'FICHE_DE_JURIDICTION':
        return formatMessage({ defaultMessage: 'Fiche de juridiction' });
      case 'NOTE_INTENTION':
        return formatMessage({ defaultMessage: "Note d'intention" });
      case 'AUTRE':
        return formatMessage({ defaultMessage: 'Autre' });
      default:
        return assertNever(type);
    }
  };
}
