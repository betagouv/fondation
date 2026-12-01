import Button from '@codegouvfr/react-dsfr/Button';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import { FormattedMessage } from 'react-intl';

import { ErrorPageLayout } from '@/shared/ui/error-page';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function CallForApplicationsNotFound() {
  return (
    <ErrorPageLayout>
      <h1>
        <FormattedMessage defaultMessage="Appel à candidatures introuvable" />
      </h1>
      <p className={cx('fr-text--sm', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="Erreur 404" />
      </p>
      <p className={cx('fr-text--lead', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="L'appel à candidatures auquel vous tentez d'accéder n'existe pas ou a été supprimé." />
      </p>
      <Button linkProps={{ to: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS }}>
        <FormattedMessage defaultMessage="Appels à candidatures" />
      </Button>
    </ErrorPageLayout>
  );
}
