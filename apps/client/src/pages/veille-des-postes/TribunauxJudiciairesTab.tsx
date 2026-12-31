import { useOutletContext } from 'react-router';

import { PresidentsTribunalJudiciaireTable } from '@/features/veille-des-postes/components/PresidentsTribunalJudiciaireTable';

import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function TribunauxJudiciairesTab() {
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();

  return (
    <PresidentsTribunalJudiciaireTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      titleSlot={titleSlot}
    />
  );
}
