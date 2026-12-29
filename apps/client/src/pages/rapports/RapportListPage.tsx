import { useOutletContext } from 'react-router';

import { MembreSessionFilesTable } from '@/features/nomination-files-table/components/MembreSessionFilesTable';
import { RapportListViewToggle } from '@/features/rapports/components/RapportListViewToggle';

import type { MembreSessionOutletContext } from './membre-session-outlet-context.type';

export function RapportListPage() {
  const { filtersSlot, session, toolbarSlot } = useOutletContext<MembreSessionOutletContext>();

  return (
    <MembreSessionFilesTable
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
