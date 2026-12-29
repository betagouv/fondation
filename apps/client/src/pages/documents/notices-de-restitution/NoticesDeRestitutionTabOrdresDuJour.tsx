import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import clsx from 'clsx';
import { FormattedMessage } from 'react-intl';

import { NoticeDeRestitutionOrdreDuJourSelectionTable } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionOrdreDuJourSelectionTable';
import { useListNoticesDeRestitutionOrdresDuJourQuery } from '@queries/ordre-du-jour.queries';

export function NoticesDeRestitutionTabOrdresDuJour() {
  const { data: ordresDuJour, isPending } = useListNoticesDeRestitutionOrdresDuJourQuery();

  if (isPending) {
    return (
      <div className="fr-container">
        <p
          className={clsx(
            'text-md text-center text-(--text-mention-grey) before:animate-spin before:content-[""]',
            cx('ri-loader-4-line'),
          )}
        >
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }

  return <NoticeDeRestitutionOrdreDuJourSelectionTable items={ordresDuJour?.items} />;
}
