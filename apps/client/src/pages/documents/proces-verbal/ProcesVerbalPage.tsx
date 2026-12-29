import { ProcesVerbalBreadCrumb } from '@/features/documents/components/proces-verbal/ProcesVerbalBreadCrumb';
import { ProcesVerbalForm } from '@/features/documents/components/proces-verbal/ProcesVerbalForm';
import { ProcesVerbalProvider } from '@/features/documents/context/ProcesVerbalProvider';

export function CreateOrUpdateProcesVerbalPage() {
  return (
    <ProcesVerbalProvider>
      <div className="fr-container fr-py-10v">
        <ProcesVerbalBreadCrumb />
        <ProcesVerbalForm />
      </div>
    </ProcesVerbalProvider>
  );
}
