import Button from '@codegouvfr/react-dsfr/Button';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import { FormattedMessage } from 'react-intl';

import { ErrorPageLayout } from '@/shared/ui/error-page';

export function VivierNotFound(props: { veilleDesPostesTab: string }) {
  return (
    <ErrorPageLayout>
      <h1>
        <FormattedMessage defaultMessage="Poste introuvable" />
      </h1>
      <p className={cx('fr-text--sm', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="Erreur 404" />
      </p>
      <p className={cx('fr-text--lead', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="Le poste dont vous cherchez les candidatures en cours n'existe pas ou n'est plus suivi par la veille des postes." />
      </p>
      <Button linkProps={{ to: props.veilleDesPostesTab }}>
        <FormattedMessage defaultMessage="Veille des postes" />
      </Button>
    </ErrorPageLayout>
  );
}
