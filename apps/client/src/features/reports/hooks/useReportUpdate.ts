import { useRef } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import type { ReportStatusEnum } from '@/shared/enums/report-status.enum';
import { failureOf, useRequestFailure } from '@/shared/hooks/useRequestFailure';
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

/** one toast for the text and one for the status, each until a save goes through */
export function useReportUpdate(props: { magistratName: string | undefined; reportId: string }) {
  const { magistratName, reportId } = props;
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure();
  const { mutateAsync } = useUpdateReportMutation(reportId);
  const lastCommentSave = useLastReportCommentSave(reportId);
  const lastSent = useRef(0);
  const lastSettled = useRef({ comment: 0, status: 0 });

  const update = async (field: keyof typeof FAILURES, changes: ReportChanges) => {
    const toastId = `report-${reportId}-${field}`;
    const order = ++lastSent.current;
    // a save may retry past the end of a later one, the only one to tell whether what is on screen is saved
    const isOutdated = () => {
      if (order < lastSettled.current[field]) return true;
      lastSettled.current[field] = order;
      return false;
    };

    try {
      // the promise rather than the onError of mutate, which TanStack skips for the save made on leaving the page
      await mutateAsync(changes);
      if (!isOutdated()) toasts.close(toastId);
    } catch (error) {
      // the query client sends a closed session back to the login
      if (failureOf(error).code === 401 || isOutdated()) return;
      toasts.error({
        action:
          field === 'comment'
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

  return {
    commentSaveStatus,
    retryComment: () => {
      if (lastCommentSave?.variables) void update('comment', lastCommentSave.variables);
    },
    updateComment: (comment: string) => update('comment', { comment }),
    updateStatus: (status: ReportStatusEnum) => update('status', { status }),
  };
}
