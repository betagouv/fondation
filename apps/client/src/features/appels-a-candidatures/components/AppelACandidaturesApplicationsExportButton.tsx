import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useExportFailure } from '@/features/nomination-files-table/hooks/useExportFailure';
import {
  type AppelACandidatures,
  useListApplicationsAsExcelMutation,
} from '@queries/appels-a-candidatures.queries';

export function AppelACandidaturesApplicationsExportButton(props: { appel: AppelACandidatures }) {
  const exportAsExcel = useListApplicationsAsExcelMutation();
  const onExportFailure = useExportFailure();

  if (!props.appel.canListApplications) return null;

  return (
    <Button
      className="min-h-9! py-1.5!"
      disabled={exportAsExcel.isPending}
      iconId="fr-icon-download-line"
      onClick={() => exportAsExcel.mutate({ appelId: props.appel.id }, { onError: onExportFailure })}
      priority="tertiary"
      size="small"
    >
      <FormattedMessage defaultMessage="Exporter le fichier Excel" />
    </Button>
  );
}
