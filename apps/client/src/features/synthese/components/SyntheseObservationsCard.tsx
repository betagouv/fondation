import { ObservationsCard } from '@/features/observations/components/ObservationsCard';
import { useSynthese } from '@/features/synthese/context/SyntheseContext';

export function SyntheseObservationsCard() {
  const { nominationFileId, sessionId, synthese } = useSynthese();

  return (
    <ObservationsCard
      magistratName={synthese.name ?? ''}
      nominationFileId={nominationFileId}
      observers={synthese.observers}
      sessionId={sessionId}
    />
  );
}
