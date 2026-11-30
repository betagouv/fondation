import { useOutletContext } from 'react-router';

import { SessionObservationsTable } from '@/features/observations/components/SessionObservationsTable';

import type { TransparenceOutletContext } from './transparence-outlet-context.type';

export function TransparenceObservationsTab() {
  const { filtersSlot, headerSlot, onSelectingChange, toolbarSlot, transparence } =
    useOutletContext<TransparenceOutletContext>();

  return (
    <SessionObservationsTable
      filtersSlot={filtersSlot}
      headerSlot={headerSlot}
      onSelectingChange={onSelectingChange}
      sessionId={transparence.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
