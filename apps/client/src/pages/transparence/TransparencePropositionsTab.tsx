import { useOutletContext } from 'react-router';

import { SgSessionPropositionsTable } from '@/features/propositions-table/components/SgSessionPropositionsTable';

import type { TransparenceOutletContext } from './transparence-outlet-context.type';

export function TransparencePropositionsTab() {
  const { filtersSlot, headerSlot, onSelectingChange, toolbarSlot, transparence } =
    useOutletContext<TransparenceOutletContext>();

  return (
    <SgSessionPropositionsTable
      canManage={!transparence.isArchived}
      filtersSlot={filtersSlot}
      formation={transparence.formation}
      headerSlot={headerSlot}
      onSelectingChange={onSelectingChange}
      outcomes={transparence.outcomes}
      scrollsWithPage
      sessionId={transparence.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
