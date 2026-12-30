import type { ButtonProps } from '@codegouvfr/react-dsfr/Button';
import ButtonsGroup from '@codegouvfr/react-dsfr/ButtonsGroup';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import { useContext } from 'react';
import { FormattedMessage } from 'react-intl';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { SyntheseContext } from '@/features/synthese/context/SyntheseContext';
import { ErrorPageLayout } from '@/shared/ui/error-page';
import { getSessionPath, ROUTE_PATHS } from '@/utils/route-path.utils';

export function SyntheseNotFound() {
  const { sessionId } = useContext(SyntheseContext);
  const isSg = useIsSg();
  const sessionPath = getSessionPath({ context: isSg ? 'sg' : 'membre', sessionId });

  const buttons: ButtonProps[] = [];

  if (isSg) {
    buttons.push({
      children: <FormattedMessage defaultMessage="Liste des propositions" />,
      linkProps: { to: sessionPath },
      priority: 'primary',
    });
  } else {
    buttons.push({
      children: <FormattedMessage defaultMessage="Liste des dossiers" />,
      linkProps: { to: { pathname: sessionPath, search: '?focus=general' } },
      priority: 'primary',
    });
  }

  buttons.push({
    children: <FormattedMessage defaultMessage="Page d'accueil" />,
    linkProps: { to: ROUTE_PATHS.TRANSPARENCES.DASHBOARD },
    priority: buttons.length ? 'secondary' : 'primary',
  });

  return (
    <ErrorPageLayout>
      <h1>
        <FormattedMessage defaultMessage="Pas de synthèse disponible" />
      </h1>
      <p className={cx('fr-text--sm', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="Erreur 404" />
      </p>
      <p className={cx('fr-text--lead', 'fr-mb-6v')}>
        <FormattedMessage defaultMessage="La synthèse à laquelle vous tentez d'accéder n'existe probablement plus." />
      </p>

      <ButtonsGroup buttons={buttons as [ButtonProps, ...ButtonProps[]]} inlineLayoutWhen="md and up" />
    </ErrorPageLayout>
  );
}
