import { useIntl } from 'react-intl';

import { RAPPORT_LOCKED } from '@/features/rapports/rapport-locked';
import type { RapportStatusEnum } from '@/shared/enums/rapport-status.enum';
import { useAutosave } from '@/shared/hooks/useAutosave';
import { failureOf, useRequestFailure } from '@/shared/hooks/useRequestFailure';
import { useToasts } from '@/shared/ui/toast';
import { rapportMutationKeys, useUpdateRapportMutation } from '@queries/rapports.queries';

const REASONS = { forbidden: RAPPORT_LOCKED };

/** one toast for the text and one for the status, each until a save goes through */
export function useRapportUpdate(props: { magistratName: string | undefined; rapportId: string }) {
  const { magistratName, rapportId } = props;
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure(REASONS);
  const { mutateAsync } = useUpdateRapportMutation(rapportId);
  const comment = useAutosave({
    failureTitle: formatMessage(
      { defaultMessage: "Le rapport sur {name} n'a pas pu être enregistré" },
      { name: magistratName },
    ),
    mutateAsync,
    mutationKey: rapportMutationKeys.update({ rapportId }),
    reasons: REASONS,
  });

  const updateStatus = async (status: RapportStatusEnum) => {
    const toastId = `rapport-${rapportId}-status`;
    try {
      await mutateAsync({ status });
      toasts.close(toastId);
    } catch (error) {
      // the query client sends a closed session back to the login
      if (failureOf(error).code === 401) return;
      toasts.error({
        description: describeFailure(error),
        id: toastId,
        title: formatMessage({ defaultMessage: "Le statut n'a pas pu être changé" }),
      });
    }
  };

  return {
    commentSaveStatus: comment.status,
    retryComment: comment.retry,
    unsavedComment: comment.unsavedText,
    updateComment: (text: string) => comment.save({ text }),
    updateStatus,
  };
}
