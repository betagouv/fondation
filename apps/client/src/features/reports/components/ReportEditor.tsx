import { useCallback } from 'react';

import { REPORT_LOCKED } from '@/features/reports/report-locked';
import {
  type FilesUploader,
  type SaveStatus,
  SCREENSHOT_FAILURES,
  type UploadFailures,
} from '@/shared/ui/tip-tap-editor';
import { useAttachScreenshotMutation } from '@queries/reports.queries';

import { ReportCommentCard } from './ReportCommentCard';

const UPLOAD_FAILURES: UploadFailures = { ...SCREENSHOT_FAILURES, forbidden: REPORT_LOCKED };

export function ReportEditor(props: {
  comment: string | null;
  isReadOnly: boolean;
  onRetry: (() => void) | undefined;
  onUpdate: (comment: string) => void;
  reportId: string;
  saveStatus: SaveStatus;
}) {
  const { reportId } = props;
  const { mutateAsync } = useAttachScreenshotMutation();

  const uploadFiles = useCallback<FilesUploader>(
    async (files: readonly File[]) => {
      const result = await mutateAsync({ files: files as File[], reportId });
      return (result?.items ?? []).map(({ id, name, url }) => ({ id, name, url: new URL(url) }));
    },
    [mutateAsync, reportId],
  );

  return (
    <ReportCommentCard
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
