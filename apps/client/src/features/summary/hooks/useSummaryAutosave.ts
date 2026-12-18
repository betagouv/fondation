import { defineMessages, useIntl } from 'react-intl';

import { useSummary } from '@/features/summary/context/SummaryContext';
import { type Autosave, useAutosave } from '@/shared/hooks/useAutosave';
import { summaryMutationKeys, useWriteSummaryMutation } from '@queries/summary.queries';

// see SummaryFilter in apps/api: an archived session, or a summary another agent wrote first and so authored, is refused with a 403
const SUMMARY_REFUSALS = defineMessages({
  forbidden: {
    defaultMessage:
      "La session a été archivée entre-temps, ou un autre agent du Secrétariat général a commencé cette synthèse : elle n'est plus modifiable.",
  },
});

export function useSummaryAutosave(): Autosave<{ text: string }> {
  const { nominationFileId, sessionId, summary } = useSummary();
  const { formatMessage } = useIntl();
  const { mutateAsync } = useWriteSummaryMutation({ nominationFileId, sessionId });

  return useAutosave({
    failureTitle: summary.name
      ? formatMessage(
          { defaultMessage: "La synthèse sur {name} n'a pas pu être enregistrée" },
          { name: summary.name },
        )
      : formatMessage({ defaultMessage: "La synthèse n'a pas pu être enregistrée" }),
    mutateAsync,
    mutationKey: summaryMutationKeys.write({ nominationFileId }),
    reasons: SUMMARY_REFUSALS,
  });
}
