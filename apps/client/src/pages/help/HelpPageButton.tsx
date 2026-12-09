import Button from '@codegouvfr/react-dsfr/Button';
import { useIntl } from 'react-intl';

import { QUICK_ACCESS_LABEL_CLASS_NAME } from '@/layout/header/quick-access';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useUser } from '@queries/auth.queries';

export function HelpPageButton() {
  const { user } = useUser();
  const { formatMessage } = useIntl();

  if (!user) return null;

  const label = formatMessage({ defaultMessage: "Centre d'aide" });

  return (
    <Button
      className="fr-mb-0 self-center"
      iconId="fr-icon-questionnaire-line"
      linkProps={{ to: ROUTE_PATHS.HELP, viewTransition: true }}
      title={label}
    >
      <span className={QUICK_ACCESS_LABEL_CLASS_NAME}>{label}</span>
    </Button>
  );
}
