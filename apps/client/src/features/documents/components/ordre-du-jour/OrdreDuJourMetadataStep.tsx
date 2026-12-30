import clsx from 'clsx';
import { FormattedMessage } from 'react-intl';

import { useOrdreDuJour } from '@/features/documents/context/OrdreDuJourContext';

import { OrdreDuJourMetadataForm } from './OrdreDuJourMetadataForm';

export function OrdreDuJourMetadataStep(props: { actionsSlot?: Element | null; className?: string }) {
  const { goToPropositions, metadata, session } = useOrdreDuJour();

  return (
    <div
      className={clsx(
        'fr-py-8v mx-[calc(50%-50vw)] grow bg-(--background-alt-grey) px-[calc(50vw-50%)]',
        props.className,
      )}
    >
      <OrdreDuJourMetadataForm
        actionsSlot={props.actionsSlot}
        className="fr-p-6v bg-(--background-default-grey)"
        defaultValues={metadata}
        formation={session.formation}
        onSubmit={goToPropositions}
        submitLabel={<FormattedMessage defaultMessage="Continuer" />}
      />
    </div>
  );
}
