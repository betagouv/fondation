import { useCallback, useMemo } from 'react';
import { defineMessages, useIntl, type MessageDescriptor } from 'react-intl';

import { type FailureReason, useRequestFailure } from '@/shared/hooks/useRequestFailure';
import { useToasts } from '@/shared/ui/toast';
import { ValidationError } from '@/utils/validation-error';

const TITLES = defineMessages({
  delete: { defaultMessage: 'La suppression de "{name}" a échoué' },
  download: { defaultMessage: 'Le téléchargement de "{name}" a échoué' },
  open: { defaultMessage: 'L\'ouverture de "{name}" a échoué' },
  upload: { defaultMessage: 'L\'ajout de "{name}" a échoué' },
});

const REASONS = defineMessages({
  forbidden: { defaultMessage: `Vous n'avez pas les droits nécessaires pour y accéder.` },
  missing: { defaultMessage: 'La pièce jointe est introuvable.' },
  timeout: { defaultMessage: 'Le serveur a mis trop de temps à répondre.' },
});

/** `reasons` replaces the messages of a failure the caller knows better, and is a constant */
export function useAttachmentFailureToast(
  reasons?: Readonly<Partial<Record<FailureReason, MessageDescriptor>>>,
) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useRequestFailure(useMemo(() => ({ ...REASONS, ...reasons }), [reasons]));

  return useCallback(
    (action: keyof typeof TITLES, name: string, error: unknown) =>
      toasts.error({
        description: ValidationError.messageOf(error) ?? describeFailure(error),
        title: formatMessage(TITLES[action], { name }),
      }),
    [describeFailure, formatMessage, toasts],
  );
}
