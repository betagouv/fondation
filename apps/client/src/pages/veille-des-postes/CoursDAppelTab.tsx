import { useOutletContext } from 'react-router';

import { PremiersPresidentsCourDAppelTable } from '@/features/veille-des-postes/components/PremiersPresidentsCourDAppelTable';

import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function CoursDAppelTab() {
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();

  return (
    <PremiersPresidentsCourDAppelTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      titleSlot={titleSlot}
    />
  );
}
