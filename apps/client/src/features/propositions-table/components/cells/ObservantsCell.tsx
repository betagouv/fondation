import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { ObservationLinks } from '@/features/observations/components/ObservationLinks';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

export function ObservantsCell({ proposition }: { proposition: SessionProposition }) {
  const isSg = useIsSgNavigation();
  const { sessionId } = usePropositionsTable();

  return (
    <ObservationLinks
      sessionId={sessionId}
      context={isSg ? 'sg' : 'membre'}
      proposition={{
        ...proposition,
        name: proposition.content.nomMagistrat,
        observantsAnnonces: proposition.content.observantsAnnonces ?? [],
      }}
    />
  );
}
