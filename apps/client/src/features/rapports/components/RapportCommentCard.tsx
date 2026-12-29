import { useIntl } from 'react-intl';

import { rapportHtmlIds } from '@/features/rapports/constants/html-ids.constants';
import { DetailsCard } from '@/shared/ui/details';
import {
  TipTapEditor,
  type FilesUploader,
  type SaveStatus,
  type UploadFailures,
} from '@/shared/ui/tip-tap-editor';

export function RapportCommentCard(props: {
  comment: string | null;
  isReadOnly?: boolean;
  onRetry: (() => void) | undefined;
  onUpdate: (comment: string) => void;
  saveStatus: SaveStatus;
  uploadFailures?: UploadFailures;
  uploadFiles?: FilesUploader;
}) {
  const { formatMessage } = useIntl();

  return (
    <DetailsCard>
      <h2 className="fr-h6" id={rapportHtmlIds.overview.comment}>
        {formatMessage({ defaultMessage: 'Rapport' })}
      </h2>

      <div className="-mt-8 [&_.ProseMirror]:min-h-60">
        <TipTapEditor
          ariaLabelledby={rapportHtmlIds.overview.comment}
          onChange={props.onUpdate}
          onRetry={props.onRetry}
          readOnly={props.isReadOnly}
          saveStatus={props.saveStatus}
          uploadFailures={props.uploadFailures}
          uploadFiles={props.uploadFiles}
          value={props.comment ?? undefined}
        />
      </div>
    </DetailsCard>
  );
}
