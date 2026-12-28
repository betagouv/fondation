import { useOutletContext } from 'react-router';

import { TribunalJudiciairePresidentsTable } from '@/features/veille-des-postes/components/TribunalJudiciairePresidentsTable';

import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function TribunauxJudiciairesTab() {
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();

  return (
    <TribunalJudiciairePresidentsTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      titleSlot={titleSlot}
    />
  );
}
