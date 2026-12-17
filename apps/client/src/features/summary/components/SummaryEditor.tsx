import { useCallback } from 'react';
import { useIntl } from 'react-intl';

import { useSummary } from '@/features/summary/context/SummaryContext';
import { useAutosave } from '@/shared/hooks/useAutosave';
import { type FilesUploader, TipTapEditor } from '@/shared/ui/tip-tap-editor';
import {
  summaryMutationKeys,
  useIncludeFileInSummaryContentMutation,
  useWriteSummaryMutation,
} from '@queries/summary.queries';

export function SummaryEditor() {
  const { sessionId, nominationFileId, summary, canWriteSummary } = useSummary();
  const { formatMessage } = useIntl();
  const { mutateAsync: writeSummary } = useWriteSummaryMutation({ nominationFileId, sessionId });
  const content = useAutosave({
    failureTitle: formatMessage(
      { defaultMessage: "La synthèse sur {name} n'a pas pu être enregistrée" },
      { name: summary.name },
    ),
    mutateAsync: writeSummary,
    mutationKey: summaryMutationKeys.write({ nominationFileId }),
  });
  const { mutateAsync: includeFiles } = useIncludeFileInSummaryContentMutation();

  const uploadFiles: FilesUploader = useCallback(
    async (files: readonly File[]) => {
      const data = await includeFiles({ sessionId, nominationFileId, files });
      return (data?.items ?? []).map(({ url, name, id }) => ({ id, name, url: new URL(url) }));
    },
    [sessionId, nominationFileId, includeFiles],
  );

  if (!canWriteSummary) return null;

  return (
    <TipTapEditor
      ariaLabelledby="synthese-title"
      onChange={(text) => void content.save({ comment: text })}
      onRetry={content.retry}
      saveStatus={content.status}
      uploadFiles={uploadFiles}
      value={content.unsavedText ?? summary.summary.content}
    />
  );
}
