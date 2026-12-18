import { useCallback } from 'react';

import { useSummary } from '@/features/summary/context/SummaryContext';
import type { Autosave } from '@/shared/hooks/useAutosave';
import { type FilesUploader, TipTapEditor } from '@/shared/ui/tip-tap-editor';
import { useIncludeFileInSummaryContentMutation } from '@queries/summary.queries';

export function SummaryEditor(props: { content: Autosave<{ text: string }>; readOnly: boolean }) {
  const { content } = props;
  const { sessionId, nominationFileId, summary } = useSummary();
  const { mutateAsync: includeFiles } = useIncludeFileInSummaryContentMutation();

  const uploadFiles: FilesUploader = useCallback(
    async (files: readonly File[]) => {
      const data = await includeFiles({ sessionId, nominationFileId, files });
      return (data?.items ?? []).map(({ url, name, id }) => ({ id, name, url: new URL(url) }));
    },
    [sessionId, nominationFileId, includeFiles],
  );

  return (
    <TipTapEditor
      ariaLabelledby="synthese-title"
      onChange={(text) => void content.save({ text })}
      onRetry={content.retry}
      readOnly={props.readOnly}
      saveStatus={content.status}
      uploadFiles={uploadFiles}
      value={content.unsavedText ?? summary.summary.content}
    />
  );
}
