import { useCallback } from 'react';
import { defineMessage } from 'react-intl';

import { type FilesUploader, SCREENSHOT_FAILURES, type UploadFailures } from '@/shared/ui/tip-tap-editor';
import { useAttachScreenshotMutation } from '@queries/reports.queries';

import { ReportCommentCard } from './ReportCommentCard';

const UPLOAD_FAILURES: UploadFailures = {
  ...SCREENSHOT_FAILURES,
  // see ReportRepository.find in apps/api/src/modules/report
  forbidden: defineMessage({
    defaultMessage: "La session a été archivée ou supprimée entre-temps : le rapport n'est plus modifiable.",
  }),
};

export function ReportEditor(props: {
  comment: string | null;
  isReadOnly: boolean;
  onUpdate: (comment: string) => void;
  reportId: string;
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
      onUpdate={props.onUpdate}
      uploadFailures={UPLOAD_FAILURES}
      uploadFiles={uploadFiles}
    />
  );
}
