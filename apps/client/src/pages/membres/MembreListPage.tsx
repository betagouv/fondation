import { MembreList } from '@/features/membres/components/MembreList';
import { MembreListHeader } from '@/features/membres/components/MembreListHeader';

export function MembreListPage() {
  return (
    <div className="fr-container fr-pt-8v fr-pb-16v">
      <MembreListHeader />
      <MembreList />
    </div>
  );
}
