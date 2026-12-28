import { useOutletContext } from 'react-router';

import { CourDAppelFirstPresidentsTable } from '@/features/veille-des-postes/components/CourDAppelFirstPresidentsTable';

import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function CoursDAppelTab() {
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();

  return (
    <CourDAppelFirstPresidentsTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      titleSlot={titleSlot}
    />
  );
}
