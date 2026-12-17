import { defineMessages, useIntl } from 'react-intl';

import { REPORT_LOCKED } from '@/features/reports/report-locked';
import type { ReportStatusEnum } from '@/shared/enums/report-status.enum';
import { failureOf, isRefusal, useRequestFailure } from '@/shared/hooks/useRequestFailure';
import type { SaveStatus } from '@/shared/ui/tip-tap-editor';
import { useToasts } from '@/shared/ui/toast';
import {
  type ReportChanges,
  useLastReportCommentSave,
  useUpdateReportMutation,
} from '@queries/reports.queries';

const FAILURES = defineMessages({
  comment: { defaultMessage: "Le rapport sur {name} n'a pas pu être enregistré" },
  status: { defaultMessage: "Le statut n'a pas pu être changé" },
});

const SAVE_STATUSES = { error: 'failed', idle: 'saved', pending: 'saving', success: 'saved' } as const;

const REASONS = { forbidden: REPORT_LOCKED };

/** one toast for the text and one for the status, each until a save goes through */
export function useReportUpdate(props: { magistratName: string | undefined; reportId: string }) {
  const { magistratName, reportId } = props;
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure(REASONS);
  const { mutateAsync } = useUpdateReportMutation(reportId);
  const lastCommentSave = useLastReportCommentSave(reportId);

  const update = async (field: keyof typeof FAILURES, changes: ReportChanges) => {
    const toastId = `report-${reportId}-${field}`;

    try {
      // the promise rather than the onError of mutate, which TanStack skips for the save made on leaving the page
      await mutateAsync(changes);
      toasts.close(toastId);
    } catch (error) {
      // the query client sends a closed session back to the login
      if (failureOf(error).code === 401) return;
      toasts.error({
        action:
          field === 'comment' && !isRefusal(error)
            ? {
                label: formatMessage({ defaultMessage: 'Réessayer' }),
                onClick: () => void update(field, changes),
              }
            : undefined,
        description: describeFailure(error),
        id: toastId,
        title: formatMessage(FAILURES[field], { name: magistratName }),
      });
    }
  };

  const commentSaveStatus: SaveStatus = lastCommentSave ? SAVE_STATUSES[lastCommentSave.status] : 'saved';
  const isCommentUnsaved = lastCommentSave?.status === 'pending' || lastCommentSave?.status === 'error';
  // sending again a text the API refused would only be refused again, as on a session archived meanwhile
  const isCommentRetryable = lastCommentSave?.status === 'error' && !isRefusal(lastCommentSave.error);

  return {
    commentSaveStatus,
    /**
     * the text a save still carries, kept as long as the save: the report read again may hold an older one.
     * A refused text too, told "Non enregistré" without a way to send it again: the member copies it rather than loses it
     */
    unsavedComment: isCommentUnsaved ? lastCommentSave.variables?.comment : undefined,
    retryComment: isCommentRetryable
      ? () => {
          if (lastCommentSave.variables) void update('comment', lastCommentSave.variables);
        }
      : undefined,
    updateComment: (comment: string) => update('comment', { comment }),
    updateStatus: (status: ReportStatusEnum) => update('status', { status }),
  };
}
