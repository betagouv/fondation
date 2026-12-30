import { useCallback } from 'react';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import type { Autosave } from '@/shared/hooks/useAutosave';
import { type FilesUploader, TipTapEditor } from '@/shared/ui/tip-tap-editor';
import { useIncludeFileInSyntheseContentMutation } from '@queries/synthese.queries';

export function SyntheseEditor(props: { content: Autosave<{ text: string }>; readOnly: boolean }) {
  const { content } = props;
  const { sessionId, nominationFileId, synthese } = useSynthese();
  const { mutateAsync: includeFiles } = useIncludeFileInSyntheseContentMutation();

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
      value={content.unsavedText ?? synthese.synthese.content}
    />
  );
}
