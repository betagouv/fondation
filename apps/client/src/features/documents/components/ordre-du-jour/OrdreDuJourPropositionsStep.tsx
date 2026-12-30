import { FormattedMessage } from 'react-intl';

import { useOrdreDuJour } from '@/features/documents/context/OrdreDuJourContext';

import { OrdreDuJourPropositionsSelectionTable } from './OrdreDuJourPropositionsSelectionTable';

export function OrdreDuJourPropositionsStep(props: {
  actionsSlot?: Element | null;
  className?: string;
  scrollsWithPage?: boolean;
}) {
  const { goToMetadata, isSubmitting, session, submit } = useOrdreDuJour();

  return (
    <OrdreDuJourPropositionsSelectionTable
      actionsSlot={props.actionsSlot}
      cancelLabel={<FormattedMessage defaultMessage="Retour" />}
      className={props.className}
      formation={session.formation}
      isSubmitting={isSubmitting}
      onCancel={goToMetadata}
      onSubmit={submit}
      outcomes={session.outcomes}
      renderSubmitLabel={(count) => (
        <FormattedMessage
          defaultMessage={`{count, plural,
            =0 {En attente de sélection}
            other {Générer l'ordre du jour}}`}
          values={{ count }}
        />
      )}
      scrollsWithPage={props.scrollsWithPage}
      sessionId={session.id}
    />
  );
}
