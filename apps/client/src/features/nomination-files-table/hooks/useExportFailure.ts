import { useCallback } from 'react';
import { useIntl } from 'react-intl';

import { useToasts } from '@/shared/ui/toast';
import { isNotFound } from '@/utils/http-exception';

export function useExportFailure() {
  const { formatMessage } = useIntl();
  const toasts = useToasts();

  return useCallback(
    (error: unknown) =>
      toasts.error({
        // what is exported was deleted while its page was open: retrying fails again
        description: isNotFound(error)
          ? formatMessage({ defaultMessage: "Ce que vous exportez n'existe plus. Rechargez la page." })
          : formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
        title: formatMessage({ defaultMessage: `L'export n'a pas pu être téléchargé` }),
      }),
    [formatMessage, toasts],
  );
}
