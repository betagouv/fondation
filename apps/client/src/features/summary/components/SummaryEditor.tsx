import { useCallback } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { useSummary } from '@/features/summary/context/SummaryContext';
import { useAutosave } from '@/shared/hooks/useAutosave';
import { type FilesUploader, TipTapEditor } from '@/shared/ui/tip-tap-editor';
import {
  summaryMutationKeys,
  useIncludeFileInSummaryContentMutation,
  useWriteSummaryMutation,
} from '@queries/summary.queries';

// see SummaryFilter in apps/api: an archived session, or a summary another agent wrote first and so authored, is refused with a 403
const SUMMARY_REFUSALS = defineMessages({
  forbidden: {
    defaultMessage:
      "La session a été archivée entre-temps, ou un autre agent du Secrétariat général a commencé cette synthèse : elle n'est plus modifiable.",
  },
});

export function SummaryEditor() {
  const { sessionId, nominationFileId, summary, canWriteSummary } = useSummary();
  const { formatMessage } = useIntl();
  const { mutateAsync: writeSummary } = useWriteSummaryMutation({ nominationFileId, sessionId });
  const content = useAutosave({
    failureTitle: summary.name
      ? formatMessage(
          { defaultMessage: "La synthèse sur {name} n'a pas pu être enregistrée" },
          { name: summary.name },
        )
      : formatMessage({ defaultMessage: "La synthèse n'a pas pu être enregistrée" }),
    mutateAsync: writeSummary,
    mutationKey: summaryMutationKeys.write({ nominationFileId }),
    reasons: SUMMARY_REFUSALS,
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
