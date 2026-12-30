import { defineMessages, useIntl } from 'react-intl';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { type Autosave, useAutosave } from '@/shared/hooks/useAutosave';
import { syntheseMutationKeys, useWriteSyntheseMutation } from '@queries/synthese.queries';

// see SyntheseFilter in apps/api: an archived session, or a synthèse another agent wrote first and so authored, is refused with a 403
const SYNTHESE_REFUSALS = defineMessages({
  forbidden: {
    defaultMessage:
      "La session a été archivée entre-temps, ou un autre agent du Secrétariat général a commencé cette synthèse : elle n'est plus modifiable.",
  },
});

export function useSyntheseAutosave(): Autosave<{ text: string }> {
  const { nominationFileId, sessionId, synthese } = useSynthese();
  const { formatMessage } = useIntl();
  const { mutateAsync } = useWriteSyntheseMutation({ nominationFileId, sessionId });

  return useAutosave({
    failureTitle: synthese.name
      ? formatMessage(
          { defaultMessage: "La synthèse sur {name} n'a pas pu être enregistrée" },
          { name: synthese.name },
        )
      : formatMessage({ defaultMessage: "La synthèse n'a pas pu être enregistrée" }),
    mutateAsync,
    mutationKey: syntheseMutationKeys.write({ nominationFileId }),
    reasons: SYNTHESE_REFUSALS,
  });
}
