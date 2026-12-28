import { useCallback } from 'react';
import { useIntl } from 'react-intl';

import { useToasts } from '@/shared/ui/toast';
import { isNotFound } from '@/utils/http-exception';

/** what to do after a failed export */
export function useExportFailureAdvice() {
  const { formatMessage } = useIntl();

  return useCallback(
    (error: unknown) =>
      // what is exported was deleted while its page was open: retrying fails again
      isNotFound(error)
        ? formatMessage({ defaultMessage: "Ce que vous exportez n'existe plus. Rechargez la page." })
        : formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
    [formatMessage],
  );
}

export function useExportFailure() {
  const { formatMessage } = useIntl();
  const adviceOf = useExportFailureAdvice();
  const toasts = useToasts();

  return useCallback(
    (error: unknown) =>
      toasts.error({
        description: adviceOf(error),
        title: formatMessage({ defaultMessage: `L'export n'a pas pu être téléchargé` }),
      }),
    [adviceOf, formatMessage, toasts],
  );
}
