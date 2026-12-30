import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { usePropositionsTable } from '../context/propositions-table.context';

export function PropositionsExportButton(props: { disabled: boolean; onExport: () => void }) {
  const { canManage } = usePropositionsTable();

  if (!canManage) return null;

  return (
    <Button
      className="min-h-9! py-1.5!"
      disabled={props.disabled}
      iconId="fr-icon-download-line"
      onClick={props.onExport}
      priority="tertiary"
      size="small"
    >
      <FormattedMessage defaultMessage="Exporter le fichier Excel" />
    </Button>
  );
}
