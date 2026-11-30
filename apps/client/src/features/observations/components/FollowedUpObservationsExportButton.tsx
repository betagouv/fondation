import Button from '@codegouvfr/react-dsfr/Button';
import RadioButtons from '@codegouvfr/react-dsfr/RadioButtons';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useExportFailure } from '@/features/nomination-files-table/hooks/useExportFailure';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { Modal } from '@/shared/ui/modal';
import {
  type FollowedUpObservationsTableState,
  useListFollowedUpObservationsAsExcelMutation,
} from '@queries/observations.queries';

/** exports both formations or one, every observation with a suite or those of the table as it is filtered */
export function FollowedUpObservationsExportButton(props: { tableState: FollowedUpObservationsTableState }) {
  const exportAsExcel = useListFollowedUpObservationsAsExcelMutation();
  const [isChoosing, setIsChoosing] = useState(false);

  return (
    <>
      <Button
        className="min-h-9! py-1.5!"
        disabled={exportAsExcel.isPending}
        iconId="fr-icon-download-line"
        onClick={() => setIsChoosing(true)}
        priority="tertiary"
        size="small"
      >
        <FormattedMessage defaultMessage="Exporter le fichier Excel" />
      </Button>
      {isChoosing && (
        <FollowedUpObservationsExportModal
          exportAsExcel={exportAsExcel}
          onClosed={() => setIsChoosing(false)}
          tableState={props.tableState}
        />
      )}
    </>
  );
}

function FollowedUpObservationsExportModal(props: {
  exportAsExcel: ReturnType<typeof useListFollowedUpObservationsAsExcelMutation>;
  onClosed: () => void;
  tableState: FollowedUpObservationsTableState;
}) {
  const { formatMessage } = useIntl();
  const onExportFailure = useExportFailure();
  const [open, setOpen] = useState(true);
  const [formation, setFormation] = useState<FormationEnum | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);

  const formations = [
    {
      hintText: formatMessage({ defaultMessage: 'Une feuille par formation' }),
      label: formatMessage({ defaultMessage: 'Siège et Parquet' }),
      value: null,
    },
    { label: formatMessage({ defaultMessage: 'Siège seulement' }), value: 'SIEGE' },
    { label: formatMessage({ defaultMessage: 'Parquet seulement' }), value: 'PARQUET' },
  ] as const;
  const scopes = [
    { label: formatMessage({ defaultMessage: 'Toutes' }), value: false },
    {
      label: formatMessage({ defaultMessage: 'Celles des filtres et de la recherche en cours' }),
      value: true,
    },
  ];

  const download = () =>
    props.exportAsExcel.mutate(
      { filters: isFiltered ? props.tableState : null, formation },
      { onError: onExportFailure, onSuccess: () => setOpen(false) },
    );

  return (
    <Modal
      actions={
        <>
          <Button onClick={() => setOpen(false)} priority="secondary">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button disabled={props.exportAsExcel.isPending} onClick={download}>
            <FormattedMessage defaultMessage="Exporter" />
          </Button>
        </>
      }
      onClose={() => setOpen(false)}
      onClosed={props.onClosed}
      open={open}
      title={<FormattedMessage defaultMessage="Exporter le suivi des observations" />}
    >
      <RadioButtons
        legend={<FormattedMessage defaultMessage="Formation" />}
        name="followed-up-observations-export-formation"
        options={formations.map(({ label, value, ...option }) => ({
          ...option,
          label,
          nativeInputProps: { checked: formation === value, onChange: () => setFormation(value) },
        }))}
      />
      <RadioButtons
        legend={<FormattedMessage defaultMessage="Observations" />}
        name="followed-up-observations-export-scope"
        options={scopes.map(({ label, value }) => ({
          label,
          nativeInputProps: { checked: isFiltered === value, onChange: () => setIsFiltered(value) },
        }))}
      />
    </Modal>
  );
}
