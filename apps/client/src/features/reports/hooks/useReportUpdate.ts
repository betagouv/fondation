import { useIntl } from 'react-intl';

import { REPORT_LOCKED } from '@/features/reports/report-locked';
import type { ReportStatusEnum } from '@/shared/enums/report-status.enum';
import { useAutosave } from '@/shared/hooks/useAutosave';
import { failureOf, useRequestFailure } from '@/shared/hooks/useRequestFailure';
import { useToasts } from '@/shared/ui/toast';
import { reportMutationKeys, useUpdateReportMutation } from '@queries/reports.queries';

const REASONS = { forbidden: REPORT_LOCKED };

/** one toast for the text and one for the status, each until a save goes through */
export function useReportUpdate(props: { magistratName: string | undefined; reportId: string }) {
  const { magistratName, reportId } = props;
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure(REASONS);
  const { mutateAsync } = useUpdateReportMutation(reportId);
  const comment = useAutosave({
    failureTitle: formatMessage(
      { defaultMessage: "Le rapport sur {name} n'a pas pu être enregistré" },
      { name: magistratName },
    ),
    mutateAsync,
    mutationKey: reportMutationKeys.update({ reportId }),
    reasons: REASONS,
  });

  const updateStatus = async (status: ReportStatusEnum) => {
    const toastId = `report-${reportId}-status`;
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
    updateComment: (text: string) => comment.save({ comment: text }),
    updateStatus,
  };
}
