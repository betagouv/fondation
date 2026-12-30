import { ObservationsCard } from '@/features/observations/components/ObservationsCard';
import { useSynthese } from '@/features/synthese/context/SyntheseContext';

export function SyntheseObservationsCard() {
  const { propositionId, sessionId, synthese } = useSynthese();

  return (
    <ObservationsCard
      magistratName={synthese.name ?? ''}
      observers={synthese.observers}
      propositionId={propositionId}
      sessionId={sessionId}
    />
  );
}
