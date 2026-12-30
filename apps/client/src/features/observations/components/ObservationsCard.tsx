import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { ObservationsModalProvider } from '@/features/observations/context/ObservationsModalProvider';
import { DetailsCard } from '@/shared/ui/details';
import { useObservationsQuery } from '@queries/observations.queries';

import { Observations } from './observations-section/Observations';

export function ObservationsCard({
  magistratName,
  observers,
  propositionId,
  sessionId,
}: {
  magistratName: string;
  observers: string[] | null;
  propositionId: string;
  sessionId: string;
}) {
  const isSg = useIsSg();
  const { data } = useObservationsQuery({ propositionId, sessionId });

  if (!observers?.length && !data?.observations.length) return null;

  return (
    <DetailsCard>
      <ObservationsModalProvider>
        <Observations
          context={isSg ? 'sg' : 'membre'}
          headingLevel={2}
          magistratName={magistratName}
          observers={observers}
          propositionId={propositionId}
          readOnly
          sessionId={sessionId}
        />
      </ObservationsModalProvider>
    </DetailsCard>
  );
}
