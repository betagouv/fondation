import { type MutationKey, type MutationState, useMutationState } from '@tanstack/react-query';
import { useIntl, type MessageDescriptor } from 'react-intl';

import {
  type FailureReason,
  failureOf,
  isRefusal,
  useRequestFailure,
} from '@/shared/hooks/useRequestFailure';
import type { SaveStatus } from '@/shared/ui/tip-tap-editor';
import { useToasts } from '@/shared/ui/toast';

/** the text a save carries, beside what may share its request, such as the status of a report */
export type TextSave = { text?: string };

export function carriesText(save: MutationState<unknown, Error, TextSave>): boolean {
  return save.variables?.text !== undefined;
}

const SAVE_STATUSES = { error: 'failed', idle: 'saved', pending: 'saving', success: 'saved' } as const;

/**
 * the state of a text saved as it is written, read from its mutation: a mutation outlives the page,
 * so the editor finds its state again on coming back. One toast tells a failure until a save goes through.
 * `mutateAsync` comes from a mutation built with `autosaveMutationOptions` (see `queries/`) and `mutationKey`; `reasons` is a constant
 */
export function useAutosave<TVariables extends TextSave>(props: {
  failureTitle: string;
  mutateAsync: (variables: TVariables) => Promise<unknown>;
  mutationKey: MutationKey;
  reasons?: Readonly<Partial<Record<FailureReason, MessageDescriptor>>>;
}) {
  const { failureTitle, mutateAsync, mutationKey } = props;
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure(props.reasons);
  const lastSave = useMutationState({
    filters: { mutationKey },
    select: (mutation) => mutation.state as MutationState<unknown, Error, TVariables>,
  }).findLast(carriesText);
  const toastId = JSON.stringify(mutationKey);

  const save = async (variables: TVariables) => {
    try {
      // the promise rather than the onError of mutate, which TanStack skips for the save made on leaving the page
      await mutateAsync(variables);
      toasts.close(toastId);
    } catch (error) {
      // the query client sends a closed session back to the login
      if (failureOf(error).code === 401) return;
      toasts.error({
        // sending again a text the API refused would only be refused again, as on a session archived meanwhile
        action: isRefusal(error)
          ? undefined
          : { label: formatMessage({ defaultMessage: 'Réessayer' }), onClick: () => void save(variables) },
        description: describeFailure(error),
        id: toastId,
        title: failureTitle,
      });
    }
  };

  const status: SaveStatus = lastSave ? SAVE_STATUSES[lastSave.status] : 'saved';
  const isUnsaved = lastSave?.status === 'pending' || lastSave?.status === 'error';
  const isRetryable = lastSave?.status === 'error' && !isRefusal(lastSave.error);

  return {
    retry: isRetryable
      ? () => {
          if (lastSave.variables) void save(lastSave.variables);
        }
      : undefined,
    save,
    status,
    /**
     * the text a save still carries, kept as long as the save: the data read again may hold an older one.
     * A refused text too, told "Non enregistré" without a way to send it again: the member copies it rather than loses it
     */
    unsavedText: isUnsaved ? lastSave.variables?.text : undefined,
  };
}
