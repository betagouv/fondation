import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useExportFailure } from '@/features/nomination-files-table/hooks/useExportFailure';
import {
  type CallForApplications,
  useListApplicationsAsExcelMutation,
} from '@queries/calls-for-applications.queries';

export function CallForApplicationsApplicationsExportButton(props: { call: CallForApplications }) {
  const exportAsExcel = useListApplicationsAsExcelMutation();
  const onExportFailure = useExportFailure();

  if (!props.call.canListApplications) return null;

  return (
    <Button
      className="min-h-9! py-1.5!"
      disabled={exportAsExcel.isPending}
      iconId="fr-icon-download-line"
      onClick={() => exportAsExcel.mutate({ callId: props.call.id }, { onError: onExportFailure })}
      priority="tertiary"
      size="small"
    >
      <FormattedMessage defaultMessage="Exporter le fichier Excel" />
    </Button>
  );
}
