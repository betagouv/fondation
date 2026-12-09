import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { QUICK_ACCESS_LABEL_CLASS_NAME } from '@/layout/header/quick-access';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useUser } from '@queries/auth.queries';

export function SurveyHeaderButton() {
  const { user } = useUser();

  if (!user) return null;

  return (
    <Button
      className="fr-mb-0 self-center"
      iconId="fr-icon-feedback-line"
      linkProps={{ to: ROUTE_PATHS.SURVEY, viewTransition: true }}
    >
      <span className={QUICK_ACCESS_LABEL_CLASS_NAME}>
        <FormattedMessage defaultMessage="Donner mon avis" />
      </span>
    </Button>
  );
}
