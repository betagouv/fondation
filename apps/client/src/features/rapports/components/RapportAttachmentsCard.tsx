import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { rapportHtmlIds } from '@/features/rapports/constants/html-ids.constants';
import { DetailsCard } from '@/shared/ui/details';
import { AttachmentFormatsHint, Upload } from '@/shared/ui/upload';
import { ATTACHMENT_FILE_TYPES } from '@/shared/ui/upload/file-types';

export function RapportAttachmentsCard(props: {
  children?: ReactNode;
  isPending?: boolean;
  isReadOnly?: boolean;
  onFilesAttached: (files: File[]) => void;
}) {
  return (
    <DetailsCard>
      <h2 className="fr-h6" id={rapportHtmlIds.overview.attachedFilesSection}>
        <FormattedMessage defaultMessage="Mes pièces jointes" />
      </h2>
      <div className="flex flex-col gap-6">
        {props.children}
        <Upload
          accept={ATTACHMENT_FILE_TYPES}
          clearOnChange
          disabled={props.isReadOnly}
          hint={<AttachmentFormatsHint />}
          isPending={props.isPending}
          multiple
          onChange={props.onFilesAttached}
        />
      </div>
    </DetailsCard>
  );
}
