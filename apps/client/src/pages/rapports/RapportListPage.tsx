import { useOutletContext } from 'react-router';

import { MembreSessionPropositionsTable } from '@/features/propositions-table/components/MembreSessionPropositionsTable';
import { RapportListViewToggle } from '@/features/rapports/components/RapportListViewToggle';

import type { MembreSessionOutletContext } from './membre-session-outlet-context.type';

export function RapportListPage() {
  const { filtersSlot, session, toolbarSlot } = useOutletContext<MembreSessionOutletContext>();

  return (
    <MembreSessionPropositionsTable
      filtersEnd={<RapportListViewToggle />}
      filtersSlot={filtersSlot}
      formation={session.formation}
      outcomes={session.outcomes}
      scrollsWithPage
      sessionId={session.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
export default RapportListPage;
