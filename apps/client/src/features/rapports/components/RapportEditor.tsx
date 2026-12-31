import { useCallback } from 'react';

import { RAPPORT_LOCKED } from '@/features/rapports/rapport-locked';
import {
  type FilesUploader,
  type SaveStatus,
  SCREENSHOT_FAILURES,
  type UploadFailures,
} from '@/shared/ui/tip-tap-editor';
import { useAttachScreenshotMutation } from '@queries/rapports.queries';

import { RapportCommentCard } from './RapportCommentCard';

const UPLOAD_FAILURES: UploadFailures = { ...SCREENSHOT_FAILURES, forbidden: RAPPORT_LOCKED };

export function RapportEditor(props: {
  comment: string | null;
  isReadOnly: boolean;
  onRetry: (() => void) | undefined;
  onUpdate: (comment: string) => void;
  rapportId: string;
  saveStatus: SaveStatus;
}) {
  const { rapportId } = props;
  const { mutateAsync } = useAttachScreenshotMutation();

  const uploadFiles = useCallback<FilesUploader>(
    async (files: readonly File[]) => {
      const result = await mutateAsync({ files: files as File[], rapportId });
      return (result?.items ?? []).map(({ id, name, url }) => ({ id, name, url: new URL(url) }));
    },
    [mutateAsync, rapportId],
  );

  return (
    <RapportCommentCard
      comment={props.comment}
      isReadOnly={props.isReadOnly}
      onRetry={props.onRetry}
      onUpdate={props.onUpdate}
      saveStatus={props.saveStatus}
      uploadFailures={UPLOAD_FAILURES}
      uploadFiles={uploadFiles}
    />
  );
}
