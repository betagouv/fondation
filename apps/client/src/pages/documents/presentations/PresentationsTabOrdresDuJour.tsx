import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import clsx from 'clsx';
import { FormattedMessage } from 'react-intl';

import { PresentationOrdreDuJourSelectionTable } from '@/features/documents/components/presentations/PresentationOrdreDuJourSelectionTable';
import { useListPresentationPlansOrdresDuJourQuery } from '@queries/ordre-du-jour.queries';

export function PresentationsTabOrdresDuJour() {
  const { data: ordresDuJour, isPending } = useListPresentationPlansOrdresDuJourQuery();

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

  return <PresentationOrdreDuJourSelectionTable items={ordresDuJour?.items} />;
}
