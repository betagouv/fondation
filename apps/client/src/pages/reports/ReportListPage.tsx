import { useOutletContext } from 'react-router';

import { MembreSessionFilesTable } from '@/features/nomination-files-table/components/MembreSessionFilesTable';
import { ReportListViewToggle } from '@/features/reports/components/ReportListViewToggle';

import type { MembreSessionOutletContext } from './membre-session-outlet-context.type';

export function ReportListPage() {
  const { filtersSlot, session, toolbarSlot } = useOutletContext<MembreSessionOutletContext>();

  return (
    <MembreSessionFilesTable
      filtersEnd={<ReportListViewToggle />}
      filtersSlot={filtersSlot}
      formation={session.formation}
      outcomes={session.outcomes}
      scrollsWithPage
      sessionId={session.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
export default ReportListPage;
