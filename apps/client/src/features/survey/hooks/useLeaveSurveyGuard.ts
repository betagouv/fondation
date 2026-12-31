import { useCallback } from 'react';
import { useIntl } from 'react-intl';

import { useLeaveGuard } from '@/shared/hooks/useLeaveGuard';

/** a questionnaire is never saved half-way: leaving it once started loses the answers */
export function useLeaveSurveyGuard(isStarted: boolean) {
  const { formatMessage } = useIntl();

  useLeaveGuard({
    content: formatMessage({
      defaultMessage:
        "Votre avis n'a pas encore été envoyé. Si vous quittez cette page, les réponses déjà saisies seront perdues.",
    }),
    i18n: {
      cancel: formatMessage({ defaultMessage: 'Continuer le questionnaire' }),
      confirm: formatMessage({ defaultMessage: 'Quitter' }),
    },
    isBlocked: useCallback(() => isStarted, [isStarted]),
    title: formatMessage({ defaultMessage: 'Quitter le questionnaire ?' }),
  });
}
